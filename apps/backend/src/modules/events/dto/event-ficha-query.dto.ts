import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';

/** `GET /events/:id` (openspec events/discovery «Ficha of an evento»). */
export class EventFichaQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'La fecha elegida en el listado. Si no es una fecha próxima de este evento, o no es un id válido, se elige la próxima.',
  })
  @IsOptional()
  date?: string;
}
