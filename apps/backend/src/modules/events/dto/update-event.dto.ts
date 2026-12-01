import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';

import { StrictBoolean } from '../../../common/validation/strict-boolean';
import { EventFieldsDto } from './create-event.dto';

/**
 * An edit replaces every editable field of the evento (openspec events/publishing
 * «Editing an evento»), with the same rules as publishing.
 */
export class UpdateEventDto extends EventFieldsDto {
  @ApiPropertyOptional({
    default: false,
    description:
      'Quita todas las imágenes; el evento vuelve a la portada generada. No se combina con partes `images`.',
  })
  @IsOptional()
  @StrictBoolean()
  removeImages?: boolean;
}
