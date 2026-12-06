import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { exportJWK, generateKeyPair, JWK, KeyLike, SignJWT } from 'jose';
import { AuthOptions } from '../../src/auth/auth.types';
import { buildIssuers } from '../../src/auth/issuers';

export const TENANT_ID = '11111111-1111-1111-1111-111111111111';
export const CLIENT_ID = '22222222-2222-2222-2222-222222222222';
export const OID = '33333333-3333-3333-3333-333333333333';

export interface TokenOptions {
  issuer?: string;
  audience?: string;
  /** Epoch seconds. */
  issuedAt?: number;
  /** Epoch seconds. */
  expiresAt?: number;
  /** Extra or overriding claims. Use undefined to drop a default claim. */
  claims?: Record<string, unknown>;
  /** Sign with this key instead of the published one (still advertises the published kid). */
  signingKey?: KeyLike;
}

/**
 * Stand-in for Entra ID: generates an RSA key pair, serves the public key as a
 * JWKS document on a local port and signs tokens with the private key.
 */
export class TestIdp {
  readonly kid = 'test-key-1';
  readonly v2Issuer = buildIssuers(TENANT_ID, 'v2')[0];
  readonly v1Issuer = buildIssuers(TENANT_ID, 'v1')[0];

  private constructor(
    private readonly server: Server,
    private readonly privateKey: KeyLike,
    readonly jwksUri: string,
  ) {}

  static async start(): Promise<TestIdp> {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'test-key-1', alg: 'RS256', use: 'sig' };
    const body = JSON.stringify({ keys: [jwk] });

    const server = createServer((req, res) => {
      if (req.url?.endsWith('/keys')) {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(body);
      } else {
        res.writeHead(404).end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    const { port } = server.address() as AddressInfo;
    return new TestIdp(server, privateKey, `http://127.0.0.1:${port}/${TENANT_ID}/discovery/v2.0/keys`);
  }

  stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.close((err) => (err ? reject(err) : resolve()));
    });
  }

  /** Validator options pointing at this mock. */
  options(overrides: Partial<AuthOptions> = {}): AuthOptions {
    return {
      jwksUri: this.jwksUri,
      issuers: [this.v2Issuer],
      audiences: [CLIENT_ID, `api://${CLIENT_ID}`],
      requiredScope: 'access_as_user',
      clockToleranceSeconds: 5,
      jwksCacheMs: 60_000,
      ...overrides,
    };
  }

  async sign(options: TokenOptions = {}): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const claims: Record<string, unknown> = {
      sub: 'subject-1',
      oid: OID,
      tid: TENANT_ID,
      scp: 'access_as_user',
      roles: ['Editor'],
      name: 'Test User',
      preferred_username: 'test.user@example.com',
      ...options.claims,
    };
    for (const key of Object.keys(claims)) {
      if (claims[key] === undefined) delete claims[key];
    }

    return new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: this.kid })
      .setIssuer(options.issuer ?? this.v2Issuer)
      .setAudience(options.audience ?? CLIENT_ID)
      .setIssuedAt(options.issuedAt ?? now)
      .setExpirationTime(options.expiresAt ?? now + 3600)
      .sign(options.signingKey ?? this.privateKey);
  }
}
