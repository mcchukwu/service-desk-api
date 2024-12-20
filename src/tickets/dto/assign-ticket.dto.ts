import { IsDefined, IsUUID, ValidateIf } from 'class-validator';

export class AssignTicketDto {
  @IsDefined()
  @ValidateIf((dto: AssignTicketDto) => dto.assigneeId !== null)
  @IsUUID()
  assigneeId: string | null;
}
