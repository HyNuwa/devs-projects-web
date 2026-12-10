import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { Public } from '../decorators/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { tagSearchKey } from './publication-tags';

@Controller('tags')
export class PublicationTagsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  suggest(@Query('q') q: unknown, @Query('scope') scope: unknown) {
    if (
      (q !== undefined && (typeof q !== 'string' || q.length > 120)) ||
      (scope !== undefined && scope !== 'classifieds' && scope !== 'events')
    ) {
      throw new BadRequestException(
        'Ingresá una búsqueda de etiquetas válida.',
      );
    }
    const prefix = tagSearchKey(typeof q === 'string' ? q : '');
    return this.prisma.$queryRaw<{ key: string; label: string }[]>`
      SELECT t.key, min(t.label) AS label
      FROM publication_tags t
      LEFT JOIN events e ON e.id = t.event_id
      LEFT JOIN classified_notices c ON c.id = t.notice_id
      WHERE strpos(t.key, ${prefix}) = 1
        AND (
          (${scope !== 'classifieds'} AND e.status = 'PUBLISHED' AND e.deleted_at IS NULL)
          OR (${scope !== 'events'} AND c.status = 'PUBLISHED' AND c.deleted_at IS NULL
            AND c.availability = 'ACTIVE' AND c.expires_at > CURRENT_TIMESTAMP)
        )
      GROUP BY t.key ORDER BY count(*) DESC, t.key LIMIT 8
    `;
  }
}
