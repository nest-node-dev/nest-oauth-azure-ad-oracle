import { ForbiddenException, Logger, UnauthorizedException } from '@nestjs/common';
import { generateKeyPair } from 'jose';
import { TokenValidatorService } from '../src/auth/token-validator.service';
import { CLIENT_ID, OID, TENANT_ID, TestIdp } from './helpers/test-idp';

describe('TokenValidatorService', () => {
  let idp: TestIdp;
  let validator: TokenValidatorService;

  beforeAll(async () => {
    Logger.overrideLogger(false);
    idp = await TestIdp.start();
    validator = new TokenValidatorService(idp.options());
  });

  afterAll(async () => {
    await idp.stop();
  });

  it('accepts a valid token and returns normalised claims', async () => {
    const claims = await validator.validate(await idp.sign({ claims: { roles: ['Admin', 'Editor'] } }));

    expect(claims.oid).toBe(OID);
    expect(claims.tid).toBe(TENANT_ID);
    expect(claims.roles).toEqual(['Admin', 'Editor']);
    expect(claims.scp).toBe('access_as_user');
  });

  it('accepts the api:// form of the audience', async () => {
    await expect(validator.validate(await idp.sign({ audience: `api://${CLIENT_ID}` }))).resolves.toBeDefined();
  });

  it('defaults roles to an empty array when the claim is absent', async () => {
    const claims = await validator.validate(await idp.sign({ claims: { roles: undefined } }));
    expect(claims.roles).toEqual([]);
  });

  it('rejects an expired token', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = await idp.sign({ issuedAt: now - 7200, expiresAt: now - 3600 });
    await expect(validator.validate(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token for another audience', async () => {
    const token = await idp.sign({ audience: '99999999-9999-9999-9999-999999999999' });
    await expect(validator.validate(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token from another issuer', async () => {
    const token = await idp.sign({ issuer: 'https://login.microsoftonline.com/other-tenant/v2.0' });
    await expect(validator.validate(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token that lacks the required scope with 403', async () => {
    const token = await idp.sign({ claims: { scp: 'something.else' } });
    await expect(validator.validate(token)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a token without any scp claim with 403', async () => {
    const token = await idp.sign({ claims: { scp: undefined } });
    await expect(validator.validate(token)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not treat a scope that merely contains the required one as a match', async () => {
    const token = await idp.sign({ claims: { scp: 'access_as_user_extended' } });
    await expect(validator.validate(token)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a token whose payload was modified after signing', async () => {
    const token = await idp.sign({ claims: { roles: ['Viewer'] } });
    const [header, payload, signature] = token.split('.');
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    decoded.roles = ['Admin'];
    const forgedPayload = Buffer.from(JSON.stringify(decoded)).toString('base64url');

    await expect(validator.validate(`${header}.${forgedPayload}.${signature}`)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a token signed with a different key under the published kid', async () => {
    const { privateKey } = await generateKeyPair('RS256');
    const token = await idp.sign({ signingKey: privateKey });
    await expect(validator.validate(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an unsigned token', async () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const token = `${encode({ alg: 'none' })}.${encode({
      iss: idp.v2Issuer,
      aud: CLIENT_ID,
      oid: OID,
      tid: TENANT_ID,
      scp: 'access_as_user',
      exp: now + 3600,
    })}.`;
    await expect(validator.validate(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token without oid', async () => {
    const token = await idp.sign({ claims: { oid: undefined } });
    await expect(validator.validate(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects garbage', async () => {
    await expect(validator.validate('not-a-jwt')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  describe('issuer versions', () => {
    it('rejects a v1 issuer when only v2 is configured', async () => {
      const token = await idp.sign({ issuer: idp.v1Issuer });
      await expect(validator.validate(token)).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('accepts both formats when both are configured', async () => {
      const both = new TokenValidatorService(idp.options({ issuers: [idp.v1Issuer, idp.v2Issuer] }));
      await expect(both.validate(await idp.sign({ issuer: idp.v1Issuer }))).resolves.toBeDefined();
      await expect(both.validate(await idp.sign({ issuer: idp.v2Issuer }))).resolves.toBeDefined();
    });
  });
});
