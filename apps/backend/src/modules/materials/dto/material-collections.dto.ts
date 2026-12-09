import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CollectionNameDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 100,
    description: 'Private collection name',
  })
  @Transform(({ obj }: { obj: Record<string, unknown> }) =>
    typeof obj.name === 'string' ? obj.name.trim() : obj.name,
  )
  @IsString()
  @Length(1, 100)
  name: string;
}
