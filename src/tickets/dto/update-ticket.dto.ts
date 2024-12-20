import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateTicketDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 150)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  description?: string;
}
