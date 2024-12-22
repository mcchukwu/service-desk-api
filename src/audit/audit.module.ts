import { Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { TicketHistoryController } from './ticket-history.controller';

@Module({
  controllers: [TicketHistoryController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
