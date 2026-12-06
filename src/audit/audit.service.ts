import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AuditLog } from '../database/models/audit-log.model';

export interface AuditEntry {
  userOid: string | null;
  tenantId: string | null;
  httpMethod: string;
  path: string;
  statusCode: number;
  ipAddress: string | null;
  durationMs: number;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectModel(AuditLog) private readonly auditLogs: typeof AuditLog) {}

  /** Never throws: a failing audit write must not fail the request. */
  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.auditLogs.create({ ...entry });
    } catch (err) {
      this.logger.error(`Could not write audit log: ${(err as Error).message}`);
    }
  }
}
