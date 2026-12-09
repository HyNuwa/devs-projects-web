import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { FollowedSubjectsQueryDto } from '../subjects/dto/followed-subjects-query.dto';
import {
  publicVisibilitySql,
  isPubliclyVisible,
} from '../moderation/visibility';

@Injectable()
export class MochilaService {
  constructor(private readonly prisma: PrismaService) {}

  async news(userId: string, query: FollowedSubjectsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 3;
    const now = new Date();
    // No first-public timestamp exists: retain the explicitly approved
    // createdAt fallback. Moderation/restoration timestamps are never used.
    const window = Prisma.sql`
      JOIN subject_follows f ON f.subject_id=m.subject_id AND f.user_id=${userId}::uuid
      JOIN subjects s ON s.id=m.subject_id
      WHERE s.code IS NOT NULL AND m.created_at>f.last_viewed_at AND ${publicVisibilitySql(now)}
    `;
    const subject = Prisma.sql`jsonb_build_object('id',s.id,'code',s.code,'name',s.name)`;
    type Row = {
      id: string;
      kind: 'MATERIAL' | 'COURSE_REVIEW' | 'EXAM_EXPERIENCE';
      title: string;
      createdAt: string;
      subject: { id: string; code: string; name: string };
    };
    const [result] = await this.prisma.$queryRaw<
      { total: number; data: Row[] }[]
    >(Prisma.sql`
      WITH news AS (
        SELECT m.id::text AS id,'MATERIAL'::text AS kind,m.title,${subject} AS subject,m.created_at AT TIME ZONE 'UTC' AS "createdAt"
        FROM materials m ${window} AND m.is_deleted=false
        UNION ALL
        SELECT m.id::text,'COURSE_REVIEW'::text,'Compartieron una reseña de cursada',${subject},m.created_at AT TIME ZONE 'UTC'
        FROM course_reviews m ${window}
        UNION ALL
        SELECT m.id::text,'EXAM_EXPERIENCE'::text,'Compartieron una experiencia de final',${subject},m.created_at AT TIME ZONE 'UTC'
        FROM exam_experiences m ${window}
      )
      SELECT (SELECT count(*)::int FROM news) AS total,
        COALESCE((SELECT jsonb_agg(to_jsonb(result)) FROM (
          SELECT * FROM news ORDER BY "createdAt" DESC,kind ASC,id ASC
          LIMIT ${limit} OFFSET ${(page - 1) * limit}
        ) result),'[]'::jsonb) AS data
    `);
    return {
      data: result.data,
      meta: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  visit(userId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'mochila-impact:' + userId}))`;
      const now = new Date();
      const previousVisit = await tx.mochilaVisit.findUnique({
        where: { userId },
        select: { userId: true },
      });
      const materials = await tx.material.findMany({
        where: { authorId: userId, isDeleted: false },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          title: true,
          publicationStatus: true,
          hiddenAt: true,
          subject: { select: { id: true, code: true, name: true } },
          _count: { select: { helpfulness: true } },
        },
      });
      const previous = new Map(
        (
          await tx.materialImpactSnapshot.findMany({
            where: { userId },
            select: { materialId: true, helpfulCount: true },
          })
        ).map((row) => [row.materialId, row.helpfulCount]),
      );
      const impacts = materials.flatMap((material) => {
        const baseline = previous.get(material.id);
        const count = material._count.helpfulness - (baseline ?? 0);
        return count > 0 && isPubliclyVisible(material, now)
          ? [
              {
                id: material.id,
                title: material.title,
                subject: material.subject,
                count,
                firstVisit: previousVisit === null,
              },
            ]
          : [];
      });
      if (materials.length) {
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO material_impact_snapshots(user_id,material_id,helpful_count,last_viewed_at)
          VALUES ${Prisma.join(materials.map((material) => Prisma.sql`(${userId}::uuid,${material.id}::uuid,${material._count.helpfulness},${now})`))}
          ON CONFLICT(user_id,material_id) DO UPDATE SET helpful_count=EXCLUDED.helpful_count,last_viewed_at=EXCLUDED.last_viewed_at
        `);
      }
      await tx.mochilaVisit.upsert({
        where: { userId },
        create: { userId, lastViewedAt: now },
        update: { lastViewedAt: now },
      });
      return { items: impacts.slice(0, 3), total: impacts.length };
    });
  }
}
