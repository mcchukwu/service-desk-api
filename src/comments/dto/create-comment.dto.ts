import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateCommentDto {
  @ApiProperty({
    example: 'The printer is on the second floor near the kitchen.',
    maxLength: 2000,
  })
  @Transform(trim)
  @IsString()
  @Length(1, 2000)
  content: string;
}
