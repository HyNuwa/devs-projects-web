import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SavedMaterialsQueryDto } from './saved-materials-query.dto';

export class CollectionCandidatesQueryDto extends SavedMaterialsQueryDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 120)
  search?: string;
}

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
