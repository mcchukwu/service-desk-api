import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, User, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{
  select: typeof publicUserSelect;
}>;

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
  }

  create(data: { email: string; name: string; passwordHash: string }) {
    return this.prisma.user.create({ data });
  }

  findAll() {
    return this.prisma.user.findMany({
      select: publicUserSelect,
      orderBy: { createdAt: 'asc' },
    });
  }

  async updateRole(id: string, role: UserRole, actorId: string) {
    if (id === actorId) {
      throw new BadRequestException('You cannot change your own role');
    }

    return this.prisma.$transaction(async (tx) => {
      // The row stays locked until commit, so an assignment cannot slip in
      // between this check and the role change.
      const users = await tx.$queryRaw<Array<{ role: UserRole }>>`
        SELECT role FROM users WHERE id = ${id}::uuid FOR UPDATE
      `;

      if (users.length === 0) {
        throw new NotFoundException('User not found');
      }

      if (users[0].role !== UserRole.REQUESTER && role === UserRole.REQUESTER) {
        const assigned = await tx.ticket.count({ where: { assigneeId: id } });

        if (assigned > 0) {
          throw new BadRequestException(
            'Unassign this user from their tickets before changing the role',
          );
        }
      }

      return tx.user.update({
        where: { id },
        data: { role },
        select: publicUserSelect,
      });
    });
  }
}
