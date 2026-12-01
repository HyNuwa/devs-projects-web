import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

export type SessionUser = { id: string; email: string; role: string };

/**
 * For `@Public()` routes that read the session when there is one: a valid
 * access token sets `req.user`, and a missing or invalid one leaves it null
 * instead of refusing the request.
 */
@Injectable()
export class OptionalSessionGuard extends AuthGuard('jwt') {
  handleRequest<TUser = SessionUser>(_error: unknown, user: TUser | false) {
    return (user || null) as TUser;
  }
}
