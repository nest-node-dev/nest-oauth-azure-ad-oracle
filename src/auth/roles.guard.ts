import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest } from './auth.types';
import { ROLES_KEY } from './roles.decorator';

/** Must run after JwtAuthGuard, it reads the claims that guard attached. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const claims = context.switchToHttp().getRequest<AuthenticatedRequest>().auth;
    if (!claims) throw new UnauthorizedException();

    const granted = claims.roles ?? [];
    if (required.some((role) => granted.includes(role))) return true;

    throw new ForbiddenException(`Requires one of the roles: ${required.join(', ')}`);
  }
}
