import { ExecutionContext } from '@nestjs/common';

/** Minimal HTTP ExecutionContext for guard tests. */
export function httpContext(
  request: Record<string, unknown>,
  handler: (...args: any[]) => unknown = () => undefined,
  controller: new (...args: any[]) => unknown = class {},
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
}
