import { Injectable } from '@nestjs/common';
import { Prisma, TicketAuditAction } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type AuditRecord = {
  ticketId: string;
  actorId: string | null;
  action: TicketAuditAction;
  field?: string | null;
  previousValue?: string | null;
  newValue?: string | null;
};

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  record(tx: Prisma.TransactionClient, entry: AuditRecord) {
    return tx.ticketAudit.create({ data: entry });
  }
}
