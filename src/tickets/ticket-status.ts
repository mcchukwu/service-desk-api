import { TicketStatus } from '@prisma/client';

export const ticketStatusTransitions: Record<TicketStatus, TicketStatus[]> = {
  [TicketStatus.OPEN]: [
    TicketStatus.IN_PROGRESS,
    TicketStatus.WAITING,
    TicketStatus.RESOLVED,
  ],
  [TicketStatus.IN_PROGRESS]: [TicketStatus.WAITING, TicketStatus.RESOLVED],
  [TicketStatus.WAITING]: [TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED],
  [TicketStatus.RESOLVED]: [TicketStatus.CLOSED, TicketStatus.OPEN],
  [TicketStatus.CLOSED]: [TicketStatus.OPEN],
};

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return ticketStatusTransitions[from].includes(to);
}

export function allowedTransitions(from: TicketStatus): TicketStatus[] {
  return ticketStatusTransitions[from];
}
