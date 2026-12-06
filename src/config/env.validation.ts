import { plainToInstance, Transform, TransformFnParams, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateIf,
  validateSync,
} from 'class-validator';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// "false" must not turn into true, so booleans are parsed by hand.
const toBoolean = ({ obj, key }: TransformFnParams): boolean => {
  const value = obj[key];
  if (typeof value === 'string') return ['true', '1', 'yes'].includes(value.trim().toLowerCase());
  return Boolean(value);
};

export class EnvironmentVariables {
  @Type(() => Number) @IsInt() @Min(1) @Max(65535)
  PORT: number = 3000;

  @Transform(toBoolean) @IsBoolean()
  SWAGGER_ENABLED: boolean = true;

  @Transform(toBoolean) @IsBoolean()
  AUDIT_READS: boolean = false;

  @Matches(GUID, { message: 'AZURE_TENANT_ID must be a GUID' })
  AZURE_TENANT_ID!: string;

  @Matches(GUID, { message: 'AZURE_CLIENT_ID must be a GUID' })
  AZURE_CLIENT_ID!: string;

  @IsString() @IsNotEmpty()
  AZURE_REQUIRED_SCOPE: string = 'access_as_user';

  @IsIn(['v1', 'v2', 'both'])
  AZURE_ISSUER_VERSION: 'v1' | 'v2' | 'both' = 'v2';

  @IsOptional() @IsString()
  AZURE_AUTHORITY_HOST?: string;

  @IsOptional() @IsString()
  AZURE_JWKS_URI?: string;

  @IsOptional() @IsString()
  AZURE_ISSUERS?: string;

  @Type(() => Number) @IsInt() @Min(0)
  AZURE_JWKS_CACHE_MS: number = 600_000;

  @Type(() => Number) @IsInt() @Min(0)
  AZURE_CLOCK_TOLERANCE_SECONDS: number = 5;

  @IsOptional() @Matches(GUID, { message: 'SWAGGER_CLIENT_ID must be a GUID' })
  SWAGGER_CLIENT_ID?: string;

  @IsOptional() @IsString()
  ORACLE_CONNECT_STRING?: string;

  @ValidateIf((o: EnvironmentVariables) => !o.ORACLE_CONNECT_STRING)
  @IsString() @IsNotEmpty()
  ORACLE_HOST?: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(65535)
  ORACLE_PORT: number = 1521;

  @ValidateIf((o: EnvironmentVariables) => !o.ORACLE_CONNECT_STRING)
  @IsString() @IsNotEmpty()
  ORACLE_SERVICE?: string;

  @IsString() @IsNotEmpty()
  ORACLE_USER!: string;

  @IsString() @IsNotEmpty()
  ORACLE_PASSWORD!: string;

  @Type(() => Number) @IsInt() @Min(1)
  ORACLE_POOL_MAX: number = 10;

  @Type(() => Number) @IsInt() @Min(0)
  ORACLE_POOL_MIN: number = 0;

  @Type(() => Number) @IsInt() @Min(0)
  ORACLE_POOL_IDLE_MS: number = 10_000;

  @Type(() => Number) @IsInt() @Min(0)
  ORACLE_POOL_ACQUIRE_MS: number = 30_000;

  @IsOptional() @IsString()
  ORACLE_CONFIG_DIR?: string;

  @IsOptional() @IsString()
  ORACLE_WALLET_LOCATION?: string;

  @IsOptional() @IsString()
  ORACLE_WALLET_PASSWORD?: string;

  @Transform(toBoolean) @IsBoolean()
  DB_AUTO_SYNC: boolean = false;

  @Transform(toBoolean) @IsBoolean()
  DB_LOGGING: boolean = false;
}

export function validateEnv(raw: Record<string, unknown>): EnvironmentVariables {
  // Empty values in .env (KEY=) count as unset.
  const cleaned = Object.fromEntries(
    Object.entries(raw).filter(([, value]) => value !== undefined && value !== ''),
  );
  const env = plainToInstance(EnvironmentVariables, cleaned, { exposeDefaultValues: true });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map((e) => `  - ${Object.values(e.constraints ?? {}).join('; ')}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  return env;
}
