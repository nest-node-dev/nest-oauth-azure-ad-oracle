import type { Request } from 'express';
import type { LocalProfile } from '../users/users.service';

/** Claims of a validated Entra ID access token. */
export interface TokenClaims {
  iss: string;
  aud: string | string[];
  sub: string;
  /** Object ID of the user (or service principal) in the tenant. */
  oid: string;
  /** Tenant ID. */
  tid: string;
  exp: number;
  iat?: number;
  nbf?: number;
  /** Space separated delegated scopes. */
  scp?: string;
  /** App roles assigned to the caller. Always an array after validation. */
  roles: string[];
  name?: string;
  preferred_username?: string;
  upn?: string;
  email?: string;
  ver?: string;
  [claim: string]: unknown;
}

export interface AuthOptions {
  jwksUri: string;
  /** Accepted values of the "iss" claim. */
  issuers: string[];
  /** Accepted values of the "aud" claim. */
  audiences: string[];
  /** Scope that must be present in "scp". */
  requiredScope: string;
  clockToleranceSeconds: number;
  jwksCacheMs: number;
}

export type AuthenticatedRequest = Request & {
  auth?: TokenClaims;
  profile?: LocalProfile;
};

export const AUTH_OPTIONS = Symbol('AUTH_OPTIONS');
