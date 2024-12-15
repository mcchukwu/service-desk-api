import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { PublicUser } from '../../users/users.service';

export const CurrentUser = createParamDecorator(
  (key: keyof PublicUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user: PublicUser }>();
    return key ? request.user[key] : request.user;
  },
);
