import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/** What a verified session tells: every business row belongs to `householdId`. */
export interface Session {
  userId: number;
  householdId: number;
}

declare module 'express-serve-static-core' {
  interface Request {
    session?: Session;
  }
}

export const CurrentSession = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Session =>
    ctx.switchToHttp().getRequest<{ session: Session }>().session,
);
