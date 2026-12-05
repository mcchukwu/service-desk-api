import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  Prisma,
  TicketAuditAction,
  TicketPriority,
  TicketStatus,
  UserRole,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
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

type LockedTicket = {
  id: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  requesterId: string;
  assigneeId: string | null;
  assigneeName: string | null;
};

type TicketChange = {
  field: string;
  previousValue: string;
  newValue: string;
};

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
  ) {}

  create(actor: PublicUser, dto: CreateTicketDto) {
    return this.prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.create({
        data: {
          title: dto.title,
          description: dto.description,
          priority: dto.priority ?? TicketPriority.MEDIUM,
          requesterId: actor.id,
        },
        include: ticketInclude,
      });

      await this.audit.record(tx, {
        ticketId: ticket.id,
        actorId: actor.id,
        action: TicketAuditAction.CREATED,
      });

      return ticket;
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
      // Keep user input literal: these are the LIKE wildcards.
      const term = query.q.replace(/[\\%_]/g, '\\$&');
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }

    return this.paginate(where, page, limit);
  }

  async findOne(actor: PublicUser, id: string) {
    const ticket = await this.loadTicket(id);
    this.assertCanView(actor, ticket);
    return ticket;
  }

  update(actor: PublicUser, id: string, dto: UpdateTicketDto) {
    return this.prisma.$transaction(async (tx) => {
      const ticket = await this.lockTicket(tx, id);
      this.assertCanView(actor, ticket);

      const changes: TicketChange[] = [];

      if (dto.title !== undefined && dto.title !== ticket.title) {
        changes.push({
          field: 'title',
          previousValue: ticket.title,
          newValue: dto.title,
        });
      }
      if (
        dto.description !== undefined &&
        dto.description !== ticket.description
      ) {
        changes.push({
          field: 'description',
          previousValue: ticket.description,
          newValue: dto.description,
        });
      }

      if (changes.length === 0) {
        return this.reloadTicket(tx, id);
      }

      const updated = await tx.ticket.update({
        where: { id },
        data: { title: dto.title, description: dto.description },
        include: ticketInclude,
      });

      for (const change of changes) {
        await this.audit.record(tx, {
          ticketId: id,
          actorId: actor.id,
          action: TicketAuditAction.UPDATED,
          ...change,
        });
      }

      return updated;
    });
  }

  assign(actor: PublicUser, id: string, assigneeId: string | null) {
    return this.prisma.$transaction(async (tx) => {
      const ticket = await this.lockTicket(tx, id);
      let assigneeName: string | null = null;

      if (assigneeId !== null) {
        const assignees = await tx.$queryRaw<
          Array<{ name: string; role: UserRole }>
        >`
          SELECT name, role FROM users WHERE id = ${assigneeId}::uuid FOR SHARE
        `;

        if (assignees.length === 0) {
          throw new NotFoundException('Assignee not found');
        }
        if (assignees[0].role === UserRole.REQUESTER) {
          throw new BadRequestException(
            'Tickets can only be assigned to an agent or an admin',
          );
        }

        assigneeName = assignees[0].name;
      }

      if (ticket.assigneeId === assigneeId) {
        return this.reloadTicket(tx, id);
      }

      const updated = await tx.ticket.update({
        where: { id },
        data: { assigneeId },
        include: ticketInclude,
      });

      await this.audit.record(tx, {
        ticketId: id,
        actorId: actor.id,
        action: TicketAuditAction.ASSIGNED,
        field: 'assignee',
        previousValue: ticket.assigneeName,
        newValue: assigneeName,
      });

      return updated;
    });
  }

  updatePriority(actor: PublicUser, id: string, priority: TicketPriority) {
    return this.prisma.$transaction(async (tx) => {
      const ticket = await this.lockTicket(tx, id);

      if (ticket.priority === priority) {
        return this.reloadTicket(tx, id);
      }

      const updated = await tx.ticket.update({
        where: { id },
        data: { priority },
        include: ticketInclude,
      });

      await this.audit.record(tx, {
        ticketId: id,
        actorId: actor.id,
        action: TicketAuditAction.PRIORITY_CHANGED,
        field: 'priority',
        previousValue: ticket.priority,
        newValue: priority,
      });

      return updated;
    });
  }

  changeStatus(actor: PublicUser, id: string, status: TicketStatus) {
    return this.prisma.$transaction(async (tx) => {
      const ticket = await this.lockTicket(tx, id);

      if (!canTransition(ticket.status, status)) {
        throw new BadRequestException(
          `Cannot change status from ${ticket.status} to ${status}. ` +
            `Allowed from ${ticket.status}: ${allowedTransitions(ticket.status).join(', ')}`,
        );
      }

      const updated = await tx.ticket.update({
        where: { id },
        data: { status },
        include: ticketInclude,
      });

      await this.audit.record(tx, {
        ticketId: id,
        actorId: actor.id,
        action: TicketAuditAction.STATUS_CHANGED,
        field: 'status',
        previousValue: ticket.status,
        newValue: status,
      });

      return updated;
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

  private reloadTicket(tx: Prisma.TransactionClient, id: string) {
    return tx.ticket.findUniqueOrThrow({
      where: { id },
      include: ticketInclude,
    });
  }

  // The row stays locked until the surrounding transaction ends, so a
  // concurrent transition is validated against the committed state.
  private async lockTicket(
    tx: Prisma.TransactionClient,
    id: string,
  ): Promise<LockedTicket> {
    const rows = await tx.$queryRaw<LockedTicket[]>`
      SELECT t.id,
             t.title,
             t.description,
             t.status,
             t.priority,
             t.requester_id AS "requesterId",
             t.assignee_id AS "assigneeId",
             a.name AS "assigneeName"
      FROM tickets t
      LEFT JOIN users a ON a.id = t.assignee_id
      WHERE t.id = ${id}::uuid
      FOR UPDATE OF t
    `;

    if (rows.length === 0) {
      throw new NotFoundException('Ticket not found');
    }

    return rows[0];
  }

  // A requester only ever sees their own tickets, so another ticket's id
  // looks just like a missing one.
  private assertCanView(
    actor: PublicUser,
    ticket: { requesterId: string },
  ): void {
    if (actor.role === UserRole.REQUESTER && ticket.requesterId !== actor.id) {
      throw new NotFoundException('Ticket not found');
    }
  }
}
