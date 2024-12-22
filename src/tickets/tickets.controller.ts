import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PublicUser } from '../users/users.service';
import { AssignTicketDto } from './dto/assign-ticket.dto';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { QueryTicketsDto } from './dto/query-tickets.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { UpdateTicketPriorityDto } from './dto/update-ticket-priority.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';
import { TicketsService } from './tickets.service';

@Controller('tickets')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Post()
  create(@Body() dto: CreateTicketDto, @CurrentUser() actor: PublicUser) {
    return this.tickets.create(actor, dto);
  }

  @Get()
  findAll(@CurrentUser() actor: PublicUser, @Query() query: QueryTicketsDto) {
    return this.tickets.findAll(actor, query);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: PublicUser,
  ) {
    return this.tickets.findOne(actor, id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTicketDto,
    @CurrentUser() actor: PublicUser,
  ) {
    return this.tickets.update(actor, id, dto);
  }

  @Patch(':id/assign')
  @Roles(UserRole.AGENT, UserRole.ADMIN)
  assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignTicketDto,
    @CurrentUser() actor: PublicUser,
  ) {
    return this.tickets.assign(actor, id, dto.assigneeId);
  }

  @Patch(':id/priority')
  @Roles(UserRole.AGENT, UserRole.ADMIN)
  updatePriority(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTicketPriorityDto,
    @CurrentUser() actor: PublicUser,
  ) {
    return this.tickets.updatePriority(actor, id, dto.priority);
  }

  @Patch(':id/status')
  @Roles(UserRole.AGENT, UserRole.ADMIN)
  changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTicketStatusDto,
    @CurrentUser() actor: PublicUser,
  ) {
    return this.tickets.changeStatus(actor, id, dto.status);
  }
}
