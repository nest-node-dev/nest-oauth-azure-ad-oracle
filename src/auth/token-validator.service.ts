import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, JWTPayload } from 'jose';
import { AUTH_OPTIONS, AuthOptions, TokenClaims } from './auth.types';

@Injectable()
export class TokenValidatorService {
  private readonly logger = new Logger(TokenValidatorService.name);
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(@Inject(AUTH_OPTIONS) private readonly options: AuthOptions) {
    // Keys are fetched lazily and cached; an unknown "kid" triggers a refetch
    // (rate limited by cooldownDuration) so key rotation is picked up.
    this.jwks = createRemoteJWKSet(new URL(options.jwksUri), {
      cacheMaxAge: options.jwksCacheMs,
      cooldownDuration: 30_000,
    });
  }

  /**
   * Verifies signature, issuer, audience, expiry and required scope.
   * Throws 401 for an invalid token and 403 when the scope is missing.
   */
  async validate(token: string): Promise<TokenClaims> {
    let payload: JWTPayload;
    try {
      const result = await jwtVerify(token, this.jwks, {
        issuer: this.options.issuers,
        audience: this.options.audiences,
        algorithms: ['RS256'],
        clockTolerance: this.options.clockToleranceSeconds,
      });
      payload = result.payload;
    } catch (err) {
      const code = (err as { code?: string }).code ?? (err as Error).name;
      this.logger.debug(`Token rejected: ${code}`);
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (typeof payload.oid !== 'string' || typeof payload.tid !== 'string') {
      this.logger.debug('Token rejected: missing oid or tid claim');
      throw new UnauthorizedException('Token does not identify a tenant user');
    }

    if (!this.hasScope(payload.scp, this.options.requiredScope)) {
      throw new ForbiddenException(`Missing required scope: ${this.options.requiredScope}`);
    }

    const roles = Array.isArray(payload.roles)
      ? payload.roles.filter((r): r is string => typeof r === 'string')
      : [];

    return { ...payload, roles } as unknown as TokenClaims;
  }

  private hasScope(scp: unknown, required: string): boolean {
    if (typeof scp !== 'string') return false;
    return scp.split(' ').includes(required);
  }
}
