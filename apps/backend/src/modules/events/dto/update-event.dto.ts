import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

import { CreateEventDto } from './create-event.dto';

/**
 * An edit replaces every editable field of the evento (openspec events/publishing
 * «Editing an evento»), with the same rules as publishing.
 */
export class UpdateEventDto extends CreateEventDto {
  @ApiPropertyOptional({
    default: false,
    description:
      'Quita todas las imágenes; el evento vuelve a la portada generada. No se combina con partes `images`.',
  })
  @IsOptional()
  // The raw value: implicit conversion would turn "false" or 1 into true.
  @Transform(({ obj }: { obj: { removeImages?: unknown } }) => obj.removeImages)
  @IsBoolean()
  removeImages?: boolean;
}
