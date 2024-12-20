import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma, TicketPriority, TicketStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  publicUserSelect,
  PublicUser,
  UsersService,
} from '../users/users.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { QueryTicketsDto } from './dto/query-tickets.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { allowedTransitions, canTransition } from './ticket-status';

export const ticketInclude = {
  requester: { select: publicUserSelect },
  assignee: { select: publicUserSelect },
} satisfies Prisma.TicketInclude;

export type TicketWithPeople = Prisma.TicketGetPayload<{
  include: typeof ticketInclude;
}>;

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
  ) {}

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

  findAll(actor: PublicUser, query: QueryTicketsDto) {
    const { page, limit } = query;
    const where: Prisma.TicketWhereInput = {};

    if (actor.role === UserRole.REQUESTER) {
      where.requesterId = actor.id;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.priority) {
      where.priority = query.priority;
    }
    if (query.assigneeId) {
      where.assigneeId = query.assigneeId;
    }
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: 'insensitive' } },
        { description: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    return this.paginate(where, page, limit);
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

  async assign(id: string, assigneeId: string | null) {
    await this.loadTicket(id);

    if (assigneeId !== null) {
      const assignee = await this.users.findById(assigneeId);

      if (!assignee) {
        throw new NotFoundException('Assignee not found');
      }
      if (assignee.role === UserRole.REQUESTER) {
        throw new BadRequestException(
          'Tickets can only be assigned to an agent or an admin',
        );
      }
    }

    return this.prisma.ticket.update({
      where: { id },
      data: { assigneeId },
      include: ticketInclude,
    });
  }

  async updatePriority(id: string, priority: TicketPriority) {
    await this.loadTicket(id);

    return this.prisma.ticket.update({
      where: { id },
      data: { priority },
      include: ticketInclude,
    });
  }

  async changeStatus(id: string, status: TicketStatus) {
    const ticket = await this.loadTicket(id);

    if (!canTransition(ticket.status, status)) {
      throw new BadRequestException(
        `Cannot change status from ${ticket.status} to ${status}. ` +
          `Allowed from ${ticket.status}: ${allowedTransitions(ticket.status).join(', ')}`,
      );
    }

    return this.prisma.ticket.update({
      where: { id },
      data: { status },
      include: ticketInclude,
    });
  }

  private async paginate(
    where: Prisma.TicketWhereInput,
    page: number,
    limit: number,
  ) {
    const [data, total] = await this.prisma.$transaction([
      this.prisma.ticket.findMany({
        where,
        include: ticketInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.ticket.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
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
