import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { FollowedSubjectsQueryDto } from './dto/followed-subjects-query.dto';
import { publicVisibility } from '../moderation/visibility';

@Injectable()
export class SubjectFollowsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertSubject(subjectId: string) {
    const subject = await this.prisma.subject.findFirst({
      where: { id: subjectId, code: { not: null } },
      select: { id: true },
    });
    if (!subject) throw new NotFoundException('Materia no encontrada');
  }

  async follow(userId: string, subjectId: string) {
    await this.assertSubject(subjectId);
    await this.prisma.subjectFollow.createMany({
      data: [{ userId, subjectId }],
      skipDuplicates: true,
    });
    return { following: true };
  }

  async unfollow(userId: string, subjectId: string) {
    await this.prisma.subjectFollow.deleteMany({
      where: { userId, subjectId },
    });
    return { following: false };
  }

  async view(userId: string, subjectId: string) {
    await this.assertSubject(subjectId);
    const now = new Date();
    // The predicate keeps overlapping requests from moving the clock backwards.
    await this.prisma.subjectFollow.updateMany({
      where: { userId, subjectId, lastViewedAt: { lt: now } },
      data: { lastViewedAt: now },
    });
    const follow = await this.prisma.subjectFollow.findUnique({
      where: { userId_subjectId: { userId, subjectId } },
      select: { subjectId: true },
    });
    return { following: Boolean(follow) };
  }

  async list(userId: string, query: FollowedSubjectsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 6;
    const where = { userId, subject: { code: { not: null } } };
    const [data, total] = await Promise.all([
      this.prisma.subjectFollow.findMany({
        where,
        orderBy: [{ followedAt: 'desc' }, { subjectId: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          followedAt: true,
          lastViewedAt: true,
          subject: { select: { id: true, code: true, name: true } },
        },
      }),
      this.prisma.subjectFollow.count({ where }),
    ]);
    const meta = { page, limit, total, totalPages: Math.ceil(total / limit) };
    if (!data.length) return { data: [], meta };

    const now = new Date();
    const subjectId = { in: data.map((follow) => follow.subject.id) };
    // There is no first-public timestamp in the content schema. Use the
    // explicitly approved creation-time fallback, never moderation changes.
    const windows = data.map((follow) => ({
      subjectId: follow.subject.id,
      createdAt: { gt: follow.lastViewedAt },
    }));
    const recentPublic = { AND: [publicVisibility(now), { OR: windows }] };
    const [resources, materials, reviews, exams] = await Promise.all([
      this.prisma.material.groupBy({
        by: ['subjectId'],
        where: { subjectId, isDeleted: false, ...publicVisibility(now) },
        _count: { _all: true },
      }),
      this.prisma.material.groupBy({
        by: ['subjectId'],
        where: { isDeleted: false, ...recentPublic },
        _count: { _all: true },
      }),
      this.prisma.courseReview.groupBy({
        by: ['subjectId'],
        where: recentPublic,
        _count: { _all: true },
      }),
      this.prisma.examExperience.groupBy({
        by: ['subjectId'],
        where: recentPublic,
        _count: { _all: true },
      }),
    ]);
    const resourceCounts = new Map(
      resources.map((group) => [group.subjectId, group._count._all]),
    );
    const noveltyCounts = new Map<string, number>();
    for (const group of [...materials, ...reviews, ...exams]) {
      noveltyCounts.set(
        group.subjectId,
        (noveltyCounts.get(group.subjectId) ?? 0) + group._count._all,
      );
    }
    return {
      data: data.map((follow) => ({
        ...follow,
        resourceCount: resourceCounts.get(follow.subject.id) ?? 0,
        noveltyCount: noveltyCounts.get(follow.subject.id) ?? 0,
      })),
      meta,
    };
  }
}
