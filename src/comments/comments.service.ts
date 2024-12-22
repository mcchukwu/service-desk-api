import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { publicUserSelect, PublicUser } from '../users/users.service';
import { assertTicketVisible } from '../tickets/ticket-access';
import { CreateCommentDto } from './dto/create-comment.dto';

export const commentInclude = {
  author: { select: publicUserSelect },
} satisfies Prisma.TicketCommentInclude;

@Injectable()
export class CommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(actor: PublicUser, ticketId: string) {
    await assertTicketVisible(this.prisma, actor, ticketId);

    const data = await this.prisma.ticketComment.findMany({
      where: { ticketId },
      include: commentInclude,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    return { data };
  }

  async create(actor: PublicUser, ticketId: string, dto: CreateCommentDto) {
    await assertTicketVisible(this.prisma, actor, ticketId);

    return this.prisma.ticketComment.create({
      data: {
        ticketId,
        authorId: actor.id,
        content: dto.content,
      },
      include: commentInclude,
    });
  }
}
