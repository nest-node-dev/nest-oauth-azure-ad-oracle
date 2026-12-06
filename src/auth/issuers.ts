export type IssuerVersion = 'v1' | 'v2' | 'both';

export const DEFAULT_AUTHORITY_HOST = 'https://login.microsoftonline.com';

/**
 * Issuer values Entra ID puts in access tokens for a tenant.
 * v1 tokens: https://sts.windows.net/{tenant}/
 * v2 tokens: https://login.microsoftonline.com/{tenant}/v2.0
 *
 * Which one you get depends on "accessTokenAcceptedVersion" in the API app manifest.
 */
export function buildIssuers(
  tenantId: string,
  version: IssuerVersion,
  authorityHost: string = DEFAULT_AUTHORITY_HOST,
): string[] {
  const v1 = `https://sts.windows.net/${tenantId}/`;
  const v2 = `${authorityHost.replace(/\/+$/, '')}/${tenantId}/v2.0`;
  if (version === 'v1') return [v1];
  if (version === 'v2') return [v2];
  return [v1, v2];
}
