import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/** `GET /events/:id` (openspec events/discovery «Ficha of an evento»). */
export class EventFichaQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'La fecha elegida en el listado. Si no es una fecha próxima de este evento, se elige la próxima.',
  })
  @IsOptional()
  @IsUUID()
  date?: string;
}
