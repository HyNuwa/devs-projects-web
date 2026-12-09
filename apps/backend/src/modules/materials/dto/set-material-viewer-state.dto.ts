import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';

import { StrictBoolean } from '../../../common/validation/strict-boolean';

export class SetMaterialHelpfulnessDto {
  @ApiProperty()
  @StrictBoolean()
  isHelpful: boolean;
}

export class SetSavedMaterialDto {
  @ApiProperty()
  @StrictBoolean()
  isSaved: boolean;

  @ApiPropertyOptional({
    minimum: 0,
    description:
      'Current private collection count explicitly confirmed by the owner',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  confirmedCollectionCount?: number;
}
