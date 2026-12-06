import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { AuthenticatedRequest } from '../auth/auth.types';
import { UsersService } from './users.service';

/**
 * Runs after the guards. For authenticated requests it upserts the local user
 * and role rows and exposes them as request.profile.
 */
@Injectable()
export class UserSyncInterceptor implements NestInterceptor {
  constructor(private readonly users: UsersService) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.auth) {
      request.profile = await this.users.syncFromClaims(request.auth);
    }
    return next.handle();
  }
}
