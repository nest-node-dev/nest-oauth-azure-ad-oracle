import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { ConfigService } from '@nestjs/config';
import { Observable, tap } from 'rxjs';
import { AuthenticatedRequest } from '../auth/auth.types';
import { AppConfig } from '../config/configuration';
import { AuditService } from './audit.service';

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Writes one AuditLog row per handled request. Requests rejected by a guard
 * never reach an interceptor, so 401/403 from the guards are not recorded here.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly auditReads: boolean;

  constructor(
    private readonly audit: AuditService,
    config: ConfigService<AppConfig, true>,
  ) {
    this.auditReads = config.get('app', { infer: true }).auditReads;
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!this.auditReads && READ_METHODS.has(request.method)) return next.handle();

    const started = Date.now();
    const successStatus: number =
      Reflect.getMetadata(HTTP_CODE_METADATA, context.getHandler()) ??
      (request.method === 'POST' ? 201 : 200);

    return next.handle().pipe(
      tap({
        next: () => void this.write(request, successStatus, started),
        error: (err: unknown) => {
          const status = err instanceof HttpException ? err.getStatus() : 500;
          void this.write(request, status, started);
        },
      }),
    );
  }

  private write(request: AuthenticatedRequest, statusCode: number, started: number): Promise<void> {
    return this.audit.record({
      userOid: request.auth?.oid ?? null,
      tenantId: request.auth?.tid ?? null,
      httpMethod: request.method,
      path: request.originalUrl.split('?')[0].slice(0, 512),
      statusCode,
      ipAddress: request.ip?.slice(0, 64) ?? null,
      durationMs: Date.now() - started,
    });
  }
}
