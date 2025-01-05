import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PublicUser } from '../users/users.service';
import { AuditService } from './audit.service';

@ApiTags('history')
@ApiBearerAuth()
@Controller('tickets')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TicketHistoryController {
  constructor(private readonly audit: AuditService) {}

  @Get(':id/history')
  @ApiOperation({ summary: 'List a ticket audit trail, newest first' })
  findHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: PublicUser,
  ) {
    return this.audit.findForTicket(actor, id);
  }
}
