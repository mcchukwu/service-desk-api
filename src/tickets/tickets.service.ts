import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TicketPriority, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { publicUserSelect, PublicUser } from '../users/users.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';

export const ticketInclude = {
  requester: { select: publicUserSelect },
  assignee: { select: publicUserSelect },
} satisfies Prisma.TicketInclude;

export type TicketWithPeople = Prisma.TicketGetPayload<{
  include: typeof ticketInclude;
}>;

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  create(actor: PublicUser, dto: CreateTicketDto) {
    return this.prisma.ticket.create({
      data: {
        title: dto.title,
        description: dto.description,
        priority: dto.priority ?? TicketPriority.MEDIUM,
        requesterId: actor.id,
      },
      include: ticketInclude,
    });
  }

  findAll(actor: PublicUser) {
    return this.prisma.ticket.findMany({
      where: actor.role === UserRole.REQUESTER ? { requesterId: actor.id } : {},
      include: ticketInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  async findOne(actor: PublicUser, id: string) {
    const ticket = await this.loadTicket(id);
    this.assertCanView(actor, ticket);
    return ticket;
  }

  async update(actor: PublicUser, id: string, dto: UpdateTicketDto) {
    const ticket = await this.loadTicket(id);
    this.assertCanView(actor, ticket);

    return this.prisma.ticket.update({
      where: { id },
      data: { title: dto.title, description: dto.description },
      include: ticketInclude,
    });
  }

  private async loadTicket(id: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: ticketInclude,
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    return ticket;
  }

  // A requester only ever sees their own tickets, so another ticket's id
  // looks just like a missing one.
  private assertCanView(actor: PublicUser, ticket: TicketWithPeople) {
    if (actor.role === UserRole.REQUESTER && ticket.requesterId !== actor.id) {
      throw new NotFoundException('Ticket not found');
    }
  }
}
