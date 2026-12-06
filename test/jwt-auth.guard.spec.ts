import { Logger, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { Public } from '../src/auth/public.decorator';
import { TokenValidatorService } from '../src/auth/token-validator.service';
import { httpContext } from './helpers/execution-context';
import { OID, TestIdp } from './helpers/test-idp';

describe('JwtAuthGuard', () => {
  let idp: TestIdp;
  let guard: JwtAuthGuard;

  beforeAll(async () => {
    Logger.overrideLogger(false);
    idp = await TestIdp.start();
    guard = new JwtAuthGuard(new TokenValidatorService(idp.options()), new Reflector());
  });

  afterAll(async () => {
    await idp.stop();
  });

  it('attaches claims to the request for a valid bearer token', async () => {
    const request: Record<string, any> = { headers: { authorization: `Bearer ${await idp.sign()}` } };

    await expect(guard.canActivate(httpContext(request))).resolves.toBe(true);
    expect(request.auth.oid).toBe(OID);
  });

  it('rejects a request without Authorization header', async () => {
    await expect(guard.canActivate(httpContext({ headers: {} }))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a non-bearer scheme', async () => {
    const request = { headers: { authorization: `Basic ${await idp.sign()}` } };
    await expect(guard.canActivate(httpContext(request))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an invalid token', async () => {
    const request = { headers: { authorization: 'Bearer abc.def.ghi' } };
    await expect(guard.canActivate(httpContext(request))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('lets @Public routes through without a token', async () => {
    class PublicController {
      @Public()
      status() {}
    }
    const context = httpContext({ headers: {} }, PublicController.prototype.status, PublicController);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});
