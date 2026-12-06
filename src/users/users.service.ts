import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction, UniqueConstraintError } from 'sequelize';
import { TokenClaims } from '../auth/auth.types';
import { UserRole } from '../database/models/user-role.model';
import { User } from '../database/models/user.model';

export interface LocalProfile {
  id: number;
  oid: string;
  tenantId: string;
  upn: string | null;
  email: string | null;
  displayName: string | null;
  lastLoginAt: Date | null;
  roles: string[];
}

// lastLoginAt is only rewritten when older than this, to avoid a write per request.
const LAST_LOGIN_REFRESH_MS = 5 * 60 * 1000;

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User) private readonly userModel: typeof User,
    @InjectModel(UserRole) private readonly roleModel: typeof UserRole,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  /** Creates or updates the local user and mirrors the token roles into app_user_roles. */
  async syncFromClaims(claims: TokenClaims): Promise<LocalProfile> {
    const roles = [...new Set(claims.roles)];

    return this.sequelize.transaction(async (transaction) => {
      const user = await this.upsertUser(claims, transaction);
      await this.syncRoles(user.id, roles, transaction);
      return this.toProfile(user, roles);
    });
  }

  private async upsertUser(claims: TokenClaims, transaction: Transaction): Promise<User> {
    const where = { oid: claims.oid, tenantId: claims.tid };
    const attrs = {
      upn: claims.preferred_username ?? claims.upn ?? null,
      email: claims.email ?? null,
      displayName: claims.name ?? null,
    };
    const now = new Date();

    let user = await this.userModel.findOne({ where, transaction });

    if (!user) {
      try {
        return await this.userModel.create({ ...where, ...attrs, lastLoginAt: now }, { transaction });
      } catch (err) {
        // A parallel first request created the row between our read and insert.
        if (!(err instanceof UniqueConstraintError)) throw err;
        user = await this.userModel.findOne({ where, transaction });
        if (!user) throw err;
      }
    }

    user.set(attrs);
    const stale = !user.lastLoginAt || now.getTime() - user.lastLoginAt.getTime() > LAST_LOGIN_REFRESH_MS;
    if (user.changed() || stale) {
      if (stale) user.lastLoginAt = now;
      await user.save({ transaction });
    }
    return user;
  }

  private async syncRoles(userId: number, roles: string[], transaction: Transaction): Promise<void> {
    const existing = await this.roleModel.findAll({ where: { userId }, transaction });
    const current = new Set(existing.map((r) => r.role));

    const removed = [...current].filter((role) => !roles.includes(role));
    const added = roles.filter((role) => !current.has(role));

    if (removed.length > 0) {
      await this.roleModel.destroy({ where: { userId, role: removed }, transaction });
    }
    for (const role of added) {
      await this.roleModel.create({ userId, role }, { transaction });
    }
  }

  private toProfile(user: User, roles: string[]): LocalProfile {
    return {
      id: user.id,
      oid: user.oid,
      tenantId: user.tenantId,
      upn: user.upn,
      email: user.email,
      displayName: user.displayName,
      lastLoginAt: user.lastLoginAt,
      roles,
    };
  }
}
