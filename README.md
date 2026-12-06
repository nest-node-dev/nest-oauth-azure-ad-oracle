# nest-oauth-azure-ad-oracle

NestJS API that validates Microsoft Entra ID (Azure AD) OAuth2/OIDC access tokens and maps the caller to a local user and roles stored in Oracle Database through Sequelize.

- Bearer tokens are verified offline against the tenant JWKS (signature, issuer, audience, expiry, required scope).
- The first valid request of a user creates a local `app_users` row; the token `roles` claim is mirrored into `app_user_roles`.
- `GET /me` returns the token claims and the local profile.
- `/projects` is a small tenant-scoped CRUD (tenant = `tid` claim) protected with `@Roles(...)`.
- Every handled write request is recorded in `app_audit_logs` by an interceptor.
- Swagger UI at `/docs` with an Authorize button that signs in against Entra ID (authorization code + PKCE).
- Oracle access uses `node-oracledb` 6 in thin mode, so no Oracle Instant Client is needed.

Stack: NestJS 10, TypeScript, Sequelize 6 + sequelize-typescript (`oracle` dialect), `oracledb`, `jose`, `@nestjs/config`, `@nestjs/swagger`, Jest.

## Request flow

```
 Client (SPA / Swagger UI / curl)            Entra ID                    This API                       Oracle
 --------------------------------            --------                    --------                       ------
        |  1. sign in, ask for scope             |                           |                             |
        |     api://<client-id>/access_as_user   |                           |                             |
        |--------------------------------------->|                           |                             |
        |  2. access token (JWT, RS256)          |                           |                             |
        |<---------------------------------------|                           |                             |
        |                                                                    |                             |
        |  3. GET /projects  Authorization: Bearer <token>                   |                             |
        |------------------------------------------------------------------->|                             |
        |                                          JwtAuthGuard              |                             |
        |                                          - fetch + cache JWKS ---->| (keys endpoint of tenant)   |
        |                                          - verify signature, iss,  |                             |
        |                                            aud, exp, scp           |                             |
        |                                          RolesGuard                |                             |
        |                                          - token roles vs @Roles   |                             |
        |                                          AuditInterceptor          |                             |
        |                                          UserSyncInterceptor ------|---- upsert user + roles -->|
        |                                          Controller (tid-scoped) --|---- query projects ------->|
        |  4. 200 JSON / 401 / 403                                           |<--- audit log row ----------|
        |<-------------------------------------------------------------------|                             |
```

Status codes: `401` for a missing, malformed, expired or otherwise invalid token; `403` when the token is valid but lacks the required scope or role.

## Quick start

```bash
npm install                 # first step: installs all dependencies
cp .env.example .env        # then fill in the Entra values (see below)
                            # make sure Oracle is running and the schema user exists (see "Oracle setup")
npm run migrate             # create tables (or set DB_AUTO_SYNC=true in development)
npm run start:dev
```

Swagger UI: http://localhost:3000/docs

Tests need neither Azure nor Oracle:

```bash
npm test
```

## Entra app registration

You need one app registration for the API. Swagger UI can use the same registration or its own.

1. **Register the API.** Entra admin center > App registrations > New registration. Single tenant. Note the *Application (client) ID* and *Directory (tenant) ID*.
2. **Expose an API.** Expose an API > Application ID URI > Set (default `api://<client-id>`). Add a scope named `access_as_user` (admins and users can consent). This name must match `AZURE_REQUIRED_SCOPE`.
3. **Token version.** Manifest > `requestedAccessTokenVersion` (in the newer manifest schema) or `accessTokenAcceptedVersion` (older schema) set to `2` to get v2 tokens (`iss` = `https://login.microsoftonline.com/<tenant>/v2.0`). Leave it `null`/`1` for v1 tokens (`iss` = `https://sts.windows.net/<tenant>/`). Set `AZURE_ISSUER_VERSION` to `v2`, `v1` or `both` accordingly.
4. **App roles.** App roles > Create app role. Allowed member types: Users/Groups. Create at least `Admin`, `Editor` and `Viewer` (value = display name used in `@Roles`). Then Enterprise applications > your app > Users and groups > assign users to roles. Roles appear in the token `roles` claim.
5. **Redirect URI for Swagger.** Authentication > Add a platform > **Single-page application**. Redirect URI: `http://localhost:3000/docs/oauth2-redirect.html`. The SPA platform is required: Swagger UI redeems the code from the browser with PKCE and Entra only allows that cross-origin for SPA redirect URIs. Do not create a client secret for this flow.
6. **Optional separate Swagger app.** Create a second registration with the SPA redirect above, then under the API registration > Expose an API > *Add a client application* with the Swagger app ID and the `access_as_user` scope. Set `SWAGGER_CLIENT_ID` to that ID.
7. Copy the IDs into `.env`.

Accepted audiences are the client ID GUID and `api://<client-id>`, which covers both token versions.

## Configuration

Validated at startup (`src/config/env.validation.ts`); the app refuses to start on invalid values.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | no | `3000` | HTTP port |
| `SWAGGER_ENABLED` | no | `true` | Serve Swagger UI at `/docs` |
| `AUDIT_READS` | no | `false` | Also audit GET/HEAD requests |
| `AZURE_TENANT_ID` | yes | | Tenant GUID |
| `AZURE_CLIENT_ID` | yes | | API client ID, used as accepted audience |
| `AZURE_REQUIRED_SCOPE` | no | `access_as_user` | Scope that must be present in `scp` |
| `AZURE_ISSUER_VERSION` | no | `v2` | `v1`, `v2` or `both` |
| `AZURE_AUTHORITY_HOST` | no | `https://login.microsoftonline.com` | Authority host (sovereign clouds) |
| `AZURE_JWKS_URI` | no | `<host>/<tenant>/discovery/v2.0/keys` | Override, for example a local mock |
| `AZURE_ISSUERS` | no | derived | Comma separated issuer list replacing the derived one |
| `AZURE_JWKS_CACHE_MS` | no | `600000` | Signing key cache lifetime |
| `AZURE_CLOCK_TOLERANCE_SECONDS` | no | `5` | Allowed clock skew |
| `SWAGGER_CLIENT_ID` | no | `AZURE_CLIENT_ID` | Client ID Swagger UI signs in with |
| `ORACLE_HOST` | yes* | | Database host |
| `ORACLE_PORT` | no | `1521` | Listener port |
| `ORACLE_SERVICE` | yes* | | Service name (not SID), for example `FREEPDB1` (Oracle Free 23) or `XEPDB1` (Express Edition 21c) |
| `ORACLE_USER` | yes | | Application schema user |
| `ORACLE_PASSWORD` | yes | | Password of that user |
| `ORACLE_CONNECT_STRING` | no | | Full connect string or TNS alias; replaces host/port/service (*not required then) |
| `ORACLE_CONFIG_DIR` | no | | Directory with `tnsnames.ora` / `sqlnet.ora` |
| `ORACLE_WALLET_LOCATION` | no | | Directory with `ewallet.pem` |
| `ORACLE_WALLET_PASSWORD` | no | | Wallet password |
| `ORACLE_POOL_MAX` / `_MIN` | no | `10` / `0` | Pool size |
| `ORACLE_POOL_IDLE_MS` | no | `10000` | Idle time before a connection is released |
| `ORACLE_POOL_ACQUIRE_MS` | no | `30000` | Max wait for a free connection |
| `DB_AUTO_SYNC` | no | `false` | Run `sequelize.sync()` at startup (development only) |
| `DB_LOGGING` | no | `false` | Log SQL |

Real values belong in `.env`, which is git-ignored. Only `.env.example` is committed.

## Oracle setup

### With a local or existing instance

Install Oracle Database Free or Express Edition on your machine (or use any instance you can reach). Connect as an administrator to the pluggable database (for example `sqlplus sys@localhost:1521/FREEPDB1 as sysdba`), create a schema user, and set `ORACLE_HOST`, `ORACLE_PORT`, `ORACLE_SERVICE`, `ORACLE_USER`, `ORACLE_PASSWORD` in `.env`:

```sql
CREATE USER portfolio_app IDENTIFIED BY "<password>" QUOTA UNLIMITED ON users;
GRANT CREATE SESSION, CREATE TABLE, CREATE SEQUENCE, CREATE VIEW TO portfolio_app;
```

### Wallet / TLS (optional)

For databases that require TLS with a wallet (for example Autonomous Database), either point `ORACLE_CONNECT_STRING` at a TNS alias and set `ORACLE_CONFIG_DIR` to the folder with `tnsnames.ora`, or paste the full `(description=...)` string. In thin mode the wallet must be the PEM variant:

```
ORACLE_CONNECT_STRING=mydb_high
ORACLE_CONFIG_DIR=./wallet
ORACLE_WALLET_LOCATION=./wallet
ORACLE_WALLET_PASSWORD=<wallet password>
```

These values are passed through to `node-oracledb` as connection options. Keep the wallet outside version control; `wallet/` is already in `.gitignore`.

### Schema management

- **Migrations** (recommended): `npm run migrate`, `npm run migrate:status`, `npm run migrate:undo`. Configured through `.sequelizerc` and `db/config.js`, which read the same `ORACLE_*` variables. Migrations live in `db/migrations`.
- **Auto sync** (development): `DB_AUTO_SYNC=true` makes the app create missing tables on start. Do not combine with migrations on the same schema, or the migration fails with `ORA-00955`.

Tables are `app_users`, `app_user_roles`, `app_projects`, `app_audit_logs`. Sequelize quotes identifiers, so names are lowercase and must be quoted in SQL tools: `SELECT * FROM "app_users"`.

## Endpoints

| Method | Path | Roles | Notes |
| --- | --- | --- | --- |
| GET | `/health` | public | liveness |
| GET | `/me` | any valid token | claims + local profile |
| GET | `/projects?limit=&offset=` | Admin, Editor, Viewer | tenant scoped list |
| GET | `/projects/:id` | Admin, Editor, Viewer | |
| POST | `/projects` | Admin, Editor | |
| PATCH | `/projects/:id` | Admin, Editor | |
| DELETE | `/projects/:id` | Admin | |

Get a token (device code flow with the Azure CLI is the quickest for testing):

```bash
TOKEN=$(az account get-access-token --scope api://<client-id>/access_as_user --query accessToken -o tsv)

curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/me

curl -X POST http://localhost:3000/projects \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Website relaunch","description":"Q3 work"}'

curl -H "Authorization: Bearer $TOKEN" "http://localhost:3000/projects?limit=10"
```

Note that the Azure CLI must be allowed to call your API (pre-authorize its client ID `04b07795-8ddb-461a-bbee-02f9e1bf7b46` under *Expose an API*), otherwise use Swagger UI.

Example `/me` response (shortened):

```json
{
  "claims": { "oid": "...", "tid": "...", "scp": "access_as_user", "roles": ["Editor"], "name": "Test User" },
  "profile": { "id": 1, "oid": "...", "tenantId": "...", "upn": "test.user@example.com", "roles": ["Editor"] }
}
```

## Project layout

```
src/
  auth/        token validation service, guards, decorators
  config/      env schema and typed configuration
  database/    Sequelize setup and models
  users/       user/role sync service + interceptor, /me
  projects/    demo CRUD resource
  audit/       audit log service + interceptor
test/          Jest specs and the local mock identity provider
db/            sequelize-cli config and migrations
```

Design notes:

- Guards authenticate and authorise without touching the database. User sync runs afterwards in an interceptor, so token validation keeps working (and is testable) without Oracle.
- Token roles are the source of truth for authorisation. The `app_user_roles` table is a local mirror for reporting and joins; it is refreshed on every request.
- `lastLoginAt` is rewritten at most every five minutes per user.
- Requests rejected by a guard (401/403) never reach an interceptor and are therefore not audited.
- Only single-tenant setups are supported: issuers are derived from `AZURE_TENANT_ID`.
- Tokens without a `scp` claim (client credentials flow) are rejected because a scope is required.

## Testing

`npm test` runs Jest. The specs generate an RSA key pair, serve its public key from a local HTTP server as a JWKS document, and sign tokens with `jose`. The validator is pointed at that server through `AZURE_JWKS_URI`-style options, so nothing talks to Azure or Oracle.

Covered: valid token, expired, wrong audience, wrong issuer, missing scope, tampered payload, foreign signing key, `alg: none`, v1/v2 issuer handling, bearer header parsing, `@Public`, and `RolesGuard` (method and class level roles).

## Troubleshooting

**Token problems**

- `401 Invalid or expired token` for a token that looks fine: compare `iss` and `aud` in the token (paste it at jwt.ms) with `AZURE_ISSUER_VERSION` and `AZURE_CLIENT_ID`. A v1 token has `iss` starting with `https://sts.windows.net/`; set `AZURE_ISSUER_VERSION=both` or change the manifest token version. The exact rejection reason (for example `ERR_JWT_EXPIRED`, `ERR_JWT_CLAIM_VALIDATION_FAILED`) is written to the application log at debug level.
- `403 Missing required scope`: the token has no `scp` entry equal to `AZURE_REQUIRED_SCOPE`. Request `api://<client-id>/access_as_user` when signing in and make sure consent was given.
- `403 Requires one of the roles`: the user is not assigned an app role in the Enterprise application, or the token was issued before the assignment (get a new one).
- Swagger sign-in fails with `AADSTS9002326` / `AADSTS50011`: the redirect URI is not registered as *Single-page application* or does not match `http://localhost:<PORT>/docs/oauth2-redirect.html` exactly.
- Time-based failures: check the server clock; `AZURE_CLOCK_TOLERANCE_SECONDS` only absorbs a few seconds.

**Oracle and thin mode**

- Thin mode is the default in `oracledb` 6, no client libraries needed. If you ever call `initOracleClient`, it switches to thick mode and requires Instant Client (`DPI-1047` when missing). This project never does.
- `ORA-12541` no listener: wrong host/port, or the database or listener is not running (`lsnrctl status`).
- `ORA-12514` listener does not know the service: use the service name (`FREEPDB1`), not the SID or the CDB name.
- `ORA-01017` invalid username/password: user and password must match the schema user you created. Changing `.env` does not change the password stored in the database; use `ALTER USER ... IDENTIFIED BY ...`.
- `ORA-01950` no privileges on tablespace: grant a quota (`ALTER USER ... QUOTA UNLIMITED ON users`).
- `ORA-00942` table or view does not exist: migrations not run, or the table is being queried with an unquoted name (names are lowercase).
- `ORA-00955` name is already used: schema created by both auto sync and migrations.
- `NJS-116` password verifier type not supported in thin mode: very old accounts; reset the password on a modern database version.
- `NJS-138` database version not supported by thin mode: thin mode needs Oracle Database 12.1 or later.
- `NJS-040` connection request timeout: pool exhausted; raise `ORACLE_POOL_MAX` or `ORACLE_POOL_ACQUIRE_MS`.
- Wallet errors (`ORA-28759`, `DPY-` / `NJS-` TLS messages): thin mode reads `ewallet.pem`, not `cwallet.sso`; check `ORACLE_WALLET_LOCATION` and the wallet password.
- The `oracle` dialect requires a Sequelize 6 release that ships it; the version range in `package.json` does.
