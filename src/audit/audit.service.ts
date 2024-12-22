import { Injectable } from '@nestjs/common';
import { Prisma, TicketAuditAction } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertTicketVisible } from '../tickets/ticket-access';
import { publicUserSelect, PublicUser } from '../users/users.service';

export type AuditRecord = {
  ticketId: string;
  actorId: string | null;
  action: TicketAuditAction;
  field?: string | null;
  previousValue?: string | null;
  newValue?: string | null;
};

const auditInclude = {
  actor: { select: publicUserSelect },
} satisfies Prisma.TicketAuditInclude;

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  record(tx: Prisma.TransactionClient, entry: AuditRecord) {
    return tx.ticketAudit.create({ data: entry });
  }

  async findForTicket(actor: PublicUser, ticketId: string) {
    await assertTicketVisible(this.prisma, actor, ticketId);

    const data = await this.prisma.ticketAudit.findMany({
      where: { ticketId },
      include: auditInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return { data };
  }
}
