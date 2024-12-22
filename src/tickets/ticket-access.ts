import { NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PublicUser } from '../users/users.service';

export type VisibleTicket = {
  id: string;
  requesterId: string;
};

// Requesters only ever see their own tickets, so a ticket they do not own
// is reported as missing rather than forbidden.
export async function assertTicketVisible(
  prisma: PrismaService,
  actor: PublicUser,
  ticketId: string,
): Promise<VisibleTicket> {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: { id: true, requesterId: true },
  });

  if (
    !ticket ||
    (actor.role === UserRole.REQUESTER && ticket.requesterId !== actor.id)
  ) {
    throw new NotFoundException('Ticket not found');
  }

  return ticket;
}
