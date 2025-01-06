import {
  PrismaClient,
  TicketAuditAction,
  TicketPriority,
  TicketStatus,
  UserRole,
} from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

// Kept in step with the auth service so seeded accounts can log in.
const passwordHashOptions: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
};

const SAMPLE_PASSWORD = 'Password123!';
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const ago = (days: number, hours = 0) =>
  new Date(Date.now() - days * DAY - hours * HOUR);

async function main() {
  const passwordHash = await argon2.hash(SAMPLE_PASSWORD, passwordHashOptions);

  await prisma.ticketAudit.deleteMany();
  await prisma.ticketComment.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.user.deleteMany();

  const [admin, agent, agent2, requester, requester2] = await Promise.all([
    prisma.user.create({
      data: {
        email: 'admin@service-desk.test',
        name: 'Ifeoma Admin',
        role: UserRole.ADMIN,
        passwordHash,
      },
    }),
    prisma.user.create({
      data: {
        email: 'agent@service-desk.test',
        name: 'Tunde Agent',
        role: UserRole.AGENT,
        passwordHash,
      },
    }),
    prisma.user.create({
      data: {
        email: 'agent2@service-desk.test',
        name: 'Sade Agent',
        role: UserRole.AGENT,
        passwordHash,
      },
    }),
    prisma.user.create({
      data: {
        email: 'requester@service-desk.test',
        name: 'Ada Requester',
        role: UserRole.REQUESTER,
        passwordHash,
      },
    }),
    prisma.user.create({
      data: {
        email: 'requester2@service-desk.test',
        name: 'Chidi Requester',
        role: UserRole.REQUESTER,
        passwordHash,
      },
    }),
  ]);

  const printer = await prisma.ticket.create({
    data: {
      title: 'Printer is offline',
      description: 'The second floor printer shows offline in the queue.',
      status: TicketStatus.OPEN,
      priority: TicketPriority.HIGH,
      requesterId: requester.id,
      assigneeId: agent.id,
      createdAt: ago(6),
      updatedAt: ago(5),
    },
  });

  const reset = await prisma.ticket.create({
    data: {
      title: 'Email password reset',
      description: 'Locked out of the shared mailbox after a phone change.',
      status: TicketStatus.OPEN,
      priority: TicketPriority.MEDIUM,
      requesterId: requester.id,
      createdAt: ago(4),
      updatedAt: ago(4),
    },
  });

  const laptop = await prisma.ticket.create({
    data: {
      title: 'Laptop will not boot',
      description: 'The laptop stops on the vendor logo after the update.',
      status: TicketStatus.IN_PROGRESS,
      priority: TicketPriority.URGENT,
      requesterId: requester2.id,
      assigneeId: agent2.id,
      createdAt: ago(3),
      updatedAt: ago(1),
    },
  });

  const projector = await prisma.ticket.create({
    data: {
      title: 'Meeting room projector',
      description: 'The projector in Room 2 has no signal over HDMI.',
      status: TicketStatus.RESOLVED,
      priority: TicketPriority.LOW,
      requesterId: requester.id,
      assigneeId: agent.id,
      createdAt: ago(2),
      updatedAt: ago(1),
    },
  });

  const finance = await prisma.ticket.create({
    data: {
      title: 'Finance share access',
      description: 'Cannot open the finance share from the new laptop.',
      status: TicketStatus.CLOSED,
      priority: TicketPriority.MEDIUM,
      requesterId: requester2.id,
      assigneeId: agent.id,
      createdAt: ago(8),
      updatedAt: ago(1),
    },
  });

  await prisma.ticketComment.createMany({
    data: [
      {
        ticketId: printer.id,
        authorId: requester.id,
        content: 'It started this morning and the queue is stuck.',
        createdAt: ago(6, 1),
      },
      {
        ticketId: printer.id,
        authorId: agent.id,
        content: 'I have asked facilities to check the print queue.',
        createdAt: ago(5),
      },
      {
        ticketId: laptop.id,
        authorId: agent2.id,
        content: 'The drive is being replaced today.',
        createdAt: ago(2),
      },
      {
        ticketId: laptop.id,
        authorId: requester2.id,
        content: 'Thank you, I can work from the spare meanwhile.',
        createdAt: ago(1),
      },
    ],
  });

  await prisma.ticketAudit.createMany({
    data: [
      {
        ticketId: printer.id,
        actorId: requester.id,
        action: TicketAuditAction.CREATED,
        createdAt: ago(6),
      },
      {
        ticketId: printer.id,
        actorId: agent.id,
        action: TicketAuditAction.ASSIGNED,
        field: 'assignee',
        previousValue: null,
        newValue: agent.name,
        createdAt: ago(6, 1),
      },
      {
        ticketId: printer.id,
        actorId: agent.id,
        action: TicketAuditAction.PRIORITY_CHANGED,
        field: 'priority',
        previousValue: TicketPriority.MEDIUM,
        newValue: TicketPriority.HIGH,
        createdAt: ago(5, 2),
      },
      {
        ticketId: reset.id,
        actorId: requester.id,
        action: TicketAuditAction.CREATED,
        createdAt: ago(4),
      },
      {
        ticketId: laptop.id,
        actorId: requester2.id,
        action: TicketAuditAction.CREATED,
        createdAt: ago(3),
      },
      {
        ticketId: laptop.id,
        actorId: agent2.id,
        action: TicketAuditAction.ASSIGNED,
        field: 'assignee',
        previousValue: null,
        newValue: agent2.name,
        createdAt: ago(3, 1),
      },
      {
        ticketId: laptop.id,
        actorId: agent2.id,
        action: TicketAuditAction.PRIORITY_CHANGED,
        field: 'priority',
        previousValue: TicketPriority.MEDIUM,
        newValue: TicketPriority.URGENT,
        createdAt: ago(2, 3),
      },
      {
        ticketId: laptop.id,
        actorId: agent2.id,
        action: TicketAuditAction.STATUS_CHANGED,
        field: 'status',
        previousValue: TicketStatus.OPEN,
        newValue: TicketStatus.IN_PROGRESS,
        createdAt: ago(2),
      },
      {
        ticketId: projector.id,
        actorId: requester.id,
        action: TicketAuditAction.CREATED,
        createdAt: ago(2),
      },
      {
        ticketId: projector.id,
        actorId: agent.id,
        action: TicketAuditAction.ASSIGNED,
        field: 'assignee',
        previousValue: null,
        newValue: agent.name,
        createdAt: ago(2, 1),
      },
      {
        ticketId: projector.id,
        actorId: agent.id,
        action: TicketAuditAction.STATUS_CHANGED,
        field: 'status',
        previousValue: TicketStatus.OPEN,
        newValue: TicketStatus.RESOLVED,
        createdAt: ago(1),
      },
      {
        ticketId: finance.id,
        actorId: requester2.id,
        action: TicketAuditAction.CREATED,
        createdAt: ago(8),
      },
      {
        ticketId: finance.id,
        actorId: admin.id,
        action: TicketAuditAction.ASSIGNED,
        field: 'assignee',
        previousValue: null,
        newValue: agent.name,
        createdAt: ago(7),
      },
      {
        ticketId: finance.id,
        actorId: agent.id,
        action: TicketAuditAction.STATUS_CHANGED,
        field: 'status',
        previousValue: TicketStatus.OPEN,
        newValue: TicketStatus.RESOLVED,
        createdAt: ago(2),
      },
      {
        ticketId: finance.id,
        actorId: agent.id,
        action: TicketAuditAction.STATUS_CHANGED,
        field: 'status',
        previousValue: TicketStatus.RESOLVED,
        newValue: TicketStatus.CLOSED,
        createdAt: ago(1),
      },
    ],
  });

  console.log('Seeded 5 users and 5 tickets.');
  console.log(`Sample password for every account: ${SAMPLE_PASSWORD}`);
  console.log('  admin@service-desk.test (ADMIN)');
  console.log('  agent@service-desk.test (AGENT)');
  console.log('  agent2@service-desk.test (AGENT)');
  console.log('  requester@service-desk.test (REQUESTER)');
  console.log('  requester2@service-desk.test (REQUESTER)');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
