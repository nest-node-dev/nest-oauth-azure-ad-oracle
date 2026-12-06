import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/** Caller needs at least one of the listed app roles (token "roles" claim). */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
