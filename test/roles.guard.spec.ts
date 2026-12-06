import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Roles } from '../src/auth/roles.decorator';
import { RolesGuard } from '../src/auth/roles.guard';
import { httpContext } from './helpers/execution-context';

class SampleController {
  @Roles('Admin', 'Editor')
  edit() {}

  open() {}
}

@Roles('Admin')
class AdminOnlyController {
  list() {}

  @Roles('Viewer')
  view() {}
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());
  const as = (roles: string[]) => ({ auth: { roles } });

  it('allows routes without role metadata', () => {
    const context = httpContext({}, SampleController.prototype.open, SampleController);
    expect(guard.canActivate(context)).toBe(true);
  });

  it('allows a caller holding any of the required roles', () => {
    const context = httpContext(as(['Editor']), SampleController.prototype.edit, SampleController);
    expect(guard.canActivate(context)).toBe(true);
  });

  it('forbids a caller with none of the required roles', () => {
    const context = httpContext(as(['Viewer']), SampleController.prototype.edit, SampleController);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('forbids a caller without roles', () => {
    const context = httpContext(as([]), SampleController.prototype.edit, SampleController);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('matches role names case sensitively', () => {
    const context = httpContext(as(['admin']), SampleController.prototype.edit, SampleController);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('answers 401 when no claims were attached', () => {
    const context = httpContext({}, SampleController.prototype.edit, SampleController);
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('uses controller level roles when the handler has none', () => {
    const allowed = httpContext(as(['Admin']), AdminOnlyController.prototype.list, AdminOnlyController);
    const denied = httpContext(as(['Editor']), AdminOnlyController.prototype.list, AdminOnlyController);
    expect(guard.canActivate(allowed)).toBe(true);
    expect(() => guard.canActivate(denied)).toThrow(ForbiddenException);
  });

  it('lets handler level roles override controller level roles', () => {
    const context = httpContext(as(['Viewer']), AdminOnlyController.prototype.view, AdminOnlyController);
    expect(guard.canActivate(context)).toBe(true);
  });
});
