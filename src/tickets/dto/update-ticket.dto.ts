import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateTicketDto {
  @ApiPropertyOptional({
    example: 'Printer is back online',
    maxLength: 150,
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 150)
  title?: string;

  @ApiPropertyOptional({
    example: 'Facilities replaced the paper tray.',
    maxLength: 5000,
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  description?: string;
}
