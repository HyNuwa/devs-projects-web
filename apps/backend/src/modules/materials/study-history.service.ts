import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  publicVisibility,
  publicVisibilitySql,
} from '../moderation/visibility';

@Injectable()
export class StudyHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async record(userId: string, materialId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`study-history:${userId}`}, 0))`;
      // A removal must run its cleanup after this write, or finish before this
      // visibility check. FOR SHARE prevents inserting activity after cleanup.
      const visible = await tx.$queryRaw<{ id: string }[]>`
        SELECT m.id FROM materials m
        WHERE m.id = ${materialId}::uuid AND NOT m.is_deleted
          AND ${publicVisibilitySql(new Date())}
        FOR SHARE`;
      if (!visible.length)
        throw new NotFoundException('Material no encontrado');
      const openedAt = new Date();
      await tx.materialStudyHistory.upsert({
        where: { userId_materialId: { userId, materialId } },
        create: { userId, materialId, openedAt },
        update: { openedAt },
      });
      const keep = await tx.materialStudyHistory.findMany({
        where: { userId },
        orderBy: [{ openedAt: 'desc' }, { materialId: 'asc' }],
        take: 20,
        select: { materialId: true },
      });
      await tx.materialStudyHistory.deleteMany({
        where: {
          userId,
          materialId: { notIn: keep.map((row) => row.materialId) },
        },
      });
      return { recorded: true };
    });
  }

  async list(userId: string) {
    const rows = await this.prisma.materialStudyHistory.findMany({
      where: {
        userId,
        material: { isDeleted: false, ...publicVisibility(new Date()) },
      },
      orderBy: [{ openedAt: 'desc' }, { materialId: 'asc' }],
      take: 3,
      select: {
        openedAt: true,
        material: {
          select: {
            id: true,
            title: true,
            resourceType: true,
            academicYear: true,
            fileType: true,
            createdAt: true,
            subject: { select: { id: true, name: true, code: true } },
            professor: { select: { name: true } },
            _count: { select: { helpfulness: true } },
          },
        },
      },
    });
    return rows.map(({ openedAt, material: { _count, ...material } }) => ({
      openedAt,
      material: { ...material, helpfulCount: _count.helpfulness },
    }));
  }
}
