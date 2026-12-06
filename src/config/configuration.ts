import { AuthOptions } from '../auth/auth.types';
import { buildIssuers, DEFAULT_AUTHORITY_HOST } from '../auth/issuers';
import { EnvironmentVariables, validateEnv } from './env.validation';

export interface DatabaseConfig {
  host?: string;
  port: number;
  service?: string;
  username: string;
  password: string;
  connectString?: string;
  configDir?: string;
  walletLocation?: string;
  walletPassword?: string;
  pool: { max: number; min: number; idle: number; acquire: number };
  autoSync: boolean;
  logging: boolean;
}

export interface AppConfig {
  app: { port: number; swaggerEnabled: boolean; auditReads: boolean };
  azure: {
    tenantId: string;
    clientId: string;
    swaggerClientId: string;
    authorizationUrl: string;
    tokenUrl: string;
    /** Fully qualified scope, api://<client id>/<scope name>. */
    apiScope: string;
    auth: AuthOptions;
  };
  database: DatabaseConfig;
}

export function buildConfig(env: EnvironmentVariables): AppConfig {
  const host = (env.AZURE_AUTHORITY_HOST ?? DEFAULT_AUTHORITY_HOST).replace(/\/+$/, '');
  const tenant = env.AZURE_TENANT_ID;

  const issuers = env.AZURE_ISSUERS
    ? env.AZURE_ISSUERS.split(',').map((s) => s.trim()).filter(Boolean)
    : buildIssuers(tenant, env.AZURE_ISSUER_VERSION, host);

  return {
    app: {
      port: env.PORT,
      swaggerEnabled: env.SWAGGER_ENABLED,
      auditReads: env.AUDIT_READS,
    },
    azure: {
      tenantId: tenant,
      clientId: env.AZURE_CLIENT_ID,
      swaggerClientId: env.SWAGGER_CLIENT_ID ?? env.AZURE_CLIENT_ID,
      authorizationUrl: `${host}/${tenant}/oauth2/v2.0/authorize`,
      tokenUrl: `${host}/${tenant}/oauth2/v2.0/token`,
      apiScope: `api://${env.AZURE_CLIENT_ID}/${env.AZURE_REQUIRED_SCOPE}`,
      auth: {
        jwksUri: env.AZURE_JWKS_URI ?? `${host}/${tenant}/discovery/v2.0/keys`,
        issuers,
        audiences: [env.AZURE_CLIENT_ID, `api://${env.AZURE_CLIENT_ID}`],
        requiredScope: env.AZURE_REQUIRED_SCOPE,
        clockToleranceSeconds: env.AZURE_CLOCK_TOLERANCE_SECONDS,
        jwksCacheMs: env.AZURE_JWKS_CACHE_MS,
      },
    },
    database: {
      host: env.ORACLE_HOST,
      port: env.ORACLE_PORT,
      service: env.ORACLE_SERVICE,
      username: env.ORACLE_USER,
      password: env.ORACLE_PASSWORD,
      connectString: env.ORACLE_CONNECT_STRING,
      configDir: env.ORACLE_CONFIG_DIR,
      walletLocation: env.ORACLE_WALLET_LOCATION,
      walletPassword: env.ORACLE_WALLET_PASSWORD,
      pool: {
        max: env.ORACLE_POOL_MAX,
        min: env.ORACLE_POOL_MIN,
        idle: env.ORACLE_POOL_IDLE_MS,
        acquire: env.ORACLE_POOL_ACQUIRE_MS,
      },
      autoSync: env.DB_AUTO_SYNC,
      logging: env.DB_LOGGING,
    },
  };
}

/** Factory for ConfigModule.load. Env validation runs first, so bad config fails at boot. */
export const loadConfig = (): AppConfig => buildConfig(validateEnv(process.env));
