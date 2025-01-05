import { ApiProperty } from '@nestjs/swagger';
import { IsDefined, IsUUID, ValidateIf } from 'class-validator';

export class AssignTicketDto {
  @ApiProperty({
    nullable: true,
    type: String,
    example: '6f6b6f1e-2a44-4b2e-9a34-6d0f8b2c1d3e',
    description: 'An agent or admin user id. Send null to unassign.',
  })
  @IsDefined()
  @ValidateIf((dto: AssignTicketDto) => dto.assigneeId !== null)
  @IsUUID()
  assigneeId: string | null;
}
