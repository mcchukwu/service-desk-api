import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TicketPriority } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateTicketDto {
  @ApiProperty({
    example: 'Printer is offline',
    maxLength: 150,
  })
  @Transform(trim)
  @IsString()
  @Length(1, 150)
  title: string;

  @ApiProperty({
    example: 'The second floor printer shows offline in the queue.',
    maxLength: 5000,
  })
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  description: string;

  @ApiPropertyOptional({
    enum: TicketPriority,
    default: TicketPriority.MEDIUM,
    example: TicketPriority.HIGH,
  })
  @IsOptional()
  @IsEnum(TicketPriority)
  priority?: TicketPriority;
}
