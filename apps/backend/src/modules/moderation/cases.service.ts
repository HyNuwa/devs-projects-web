import { tagSelect } from '../../common/tags/publication-tags';
import { Injectable, NotFoundException } from '@nestjs/common';
import * as path from 'path';
import type { Actor } from './sanctions.service';
import { assertCaseInScope, caseWhere, narrow, scopeOf } from './scope';

import type {
  ModerationTargetType,
  Prisma,
  PublicationStatus,
  ReportReason,
} from '../../generated/prisma';
import type { Role } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { targetColumns } from './publication-policy.service';
import { suggestedStep } from './escalera';
import { canSanction } from './sanction-rules';
import {
  type AnonymousHistory,
  anonymousHistoryFor,
  emptyHistory,
  loadHistories,
} from './escalera-history';
import { groupQueue } from './queue';
import { isQualifiedReporter } from './rules';
import { isOverdueHidden } from './visibility';

const subjectSelect = { select: { id: true, code: true, name: true } } as const;
const entryStatus = {
  publicationStatus: true,
  hiddenAt: true,
  subject: subjectSelect,
} as const;

const caseInclude = {
  material: {
    select: {
      id: true,
      title: true,
      description: true,
      authorId: true,
      fileType: true,
      resourceType: true,
      academicYear: true,
      drivePreviewUrl: true,
      ...entryStatus,
    },
  },
  courseReview: {
    select: {
      id: true,
      userId: true,
      isAnonymous: true,
      comment: true,
      recommendation: true,
      academicYear: true,
      ...entryStatus,
    },
  },
  examExperience: {
    select: {
      id: true,
      userId: true,
      isAnonymous: true,
      comment: true,
      topics: true,
      year: true,
      ...entryStatus,
    },
  },
  event: {
    select: {
      id: true,
      authorId: true,
      title: true,
      description: true,
      tags: tagSelect,
      category: true,
      modality: true,
      place: true,
      onlineUrl: true,
      registrationUrl: true,
      isFree: true,
      priceNote: true,
      capacity: true,
      audience: true,
      status: true,
      hiddenAt: true,
      faculty: { select: { id: true, name: true, shortName: true } },
      // Every fecha, past ones included, and every flyer in order.
      dates: {
        orderBy: { startsAt: 'asc' },
        select: { startsAt: true, endsAt: true },
      },
      images: {
        orderBy: { position: 'asc' },
        select: { path: true, position: true },
      },
    },
  },
  reports: {
    where: { status: 'OPEN' },
    orderBy: { createdAt: 'asc' },
    select: {
      reason: true,
      explanation: true,
      createdAt: true,
      reporterId: true,
      priority: true,
      reporter: { select: { createdAt: true, emailVerified: true } },
    },
  },
  classified: {
    select: {
      id: true,
      authorId: true,
      title: true,
      description: true,
      tags: tagSelect,
      intent: true,
      status: true,
      hiddenAt: true,
      faculty: { select: { id: true, name: true, shortName: true } },
      photos: {
        orderBy: { position: 'asc' },
        select: { id: true, position: true },
      },
    },
  },
} satisfies Prisma.ModerationCaseInclude;

type CaseRecord = Prisma.ModerationCaseGetPayload<{
  include: typeof caseInclude;
}>;

type CaseTarget = {
  type: ModerationTargetType;
  id: string;
  authorId: string;
  isAnonymous: boolean;
  label: string;
  status: PublicationStatus;
  hiddenAt: Date | null;
  /** Null for an evento, which belongs to a facultad instead (in `content`). */
  subject: { id: string; code: string | null; name: string } | null;
  content: Record<string, unknown>;
};

function caseTarget(record: CaseRecord): CaseTarget {
  if (record.classified) {
    const { authorId, status, hiddenAt, ...content } = record.classified;
    return {
      type: 'CLASSIFIED',
      id: content.id,
      authorId,
      isAnonymous: false,
      label: content.title,
      status,
      hiddenAt,
      subject: null,
      content,
    };
  }
  if (record.event) {
    const { authorId, status, hiddenAt, images, tags, ...rest } = record.event;
    return {
      type: 'EVENT',
      id: rest.id,
      authorId,
      isAnonymous: false,
      label: rest.title,
      status,
      hiddenAt,
      subject: null,
      // Without flyers the cover is null and the panel draws the generated one.
      content: {
        cover: images[0]?.path ?? null,
        images,
        ...rest,
        ...(tags.length ? { tags } : {}),
      },
    };
  }
  if (record.material) {
    const { authorId, title, publicationStatus, hiddenAt, subject, ...rest } =
      record.material;
    return {
      type: 'MATERIAL',
      id: rest.id,
      authorId,
      isAnonymous: false,
      label: title,
      status: publicationStatus,
      hiddenAt,
      subject,
      content: { title, ...rest },
    };
  }
  const entry = record.courseReview ?? record.examExperience;
  if (!entry) throw new NotFoundException('El contenido ya no existe');
  const { userId, isAnonymous, publicationStatus, hiddenAt, subject, ...rest } =
    entry;
  return {
    type: record.courseReview ? 'COURSE_REVIEW' : 'EXAM_EXPERIENCE',
    id: rest.id,
    authorId: userId,
    isAnonymous,
    label: record.courseReview ? 'Reseña de cursada' : 'Experiencia de final',
    status: publicationStatus,
    hiddenAt,
    subject,
    content: rest,
  };
}

function topReason(reports: Array<{ reason: ReportReason }>) {
  const counts = new Map<ReportReason, number>();
  for (const { reason } of reports) {
    counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

const REMOVAL_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;

/** The moderation queue and caso detail (openspec moderation/cases). */
@Injectable()
export class CasesService {
  constructor(private readonly prisma: PrismaService) {}

  async queue(viewer: Actor, facultyId?: string) {
    const now = new Date();
    const scope = narrow(await scopeOf(this.prisma, viewer), facultyId);
    const records = await this.prisma.moderationCase.findMany({
      where: { status: 'OPEN', ...caseWhere(scope) },
      include: caseInclude,
    });

    const items = records.map((record) => {
      const target = caseTarget(record);
      return {
        caseId: record.id,
        kind: record.kind,
        targetType: target.type,
        targetId: target.id,
        label: target.label,
        subject: target.subject,
        isAnonymous: target.isAnonymous,
        targetStatus: target.status,
        reportCount: record.reports.length,
        topReason: topReason(record.reports),
        highPriority: record.highPriority,
        priorityReport: record.reports.some((report) => report.priority),
        openedAt: record.openedAt,
        hiddenAt: target.hiddenAt,
        overdueHidden: isOverdueHidden(
          { publicationStatus: target.status, hiddenAt: target.hiddenAt },
          now,
        ),
      };
    });

    for (const item of items.filter((entry) => entry.overdueHidden)) {
      await this.recordOverdue(item.caseId, {
        type: item.targetType,
        id: item.targetId,
      });
    }

    // The priority of a reporte only orders the queue; moderators never see it.
    const groups = groupQueue(items, now);
    const hide = <T extends { priorityReport: boolean }>(entries: T[]) =>
      entries.map(({ priorityReport: _priority, ...entry }) => entry);
    return {
      vencidos: hide(groups.vencidos),
      hidden: hide(groups.hidden),
      priorReview: hide(groups.priorReview),
      reported: hide(groups.reported),
    };
  }

  async detail(
    caseId: string,
    viewerId: string,
    viewerRole: Role = 'MODERATOR',
  ) {
    await assertCaseInScope(
      this.prisma,
      { id: viewerId, role: viewerRole },
      caseId,
    );
    const record = await this.prisma.moderationCase.findUnique({
      where: { id: caseId },
      include: caseInclude,
    });
    if (!record) throw new NotFoundException('Caso no encontrado');

    const target = caseTarget(record);
    const columns = targetColumns(target);
    // A MODERATOR's view of a signed caso's author ignores anonymous content too:
    // comparing it before and after an anonymous retiro would name its author.
    const anonymous = anonymousHistoryFor(viewerRole);
    const [author, history] = await Promise.all([
      target.isAnonymous
        ? null
        : this.authorSummary(target.authorId, { anonymous }),
      this.prisma.moderationCase.findMany({
        where: {
          status: 'CLOSED',
          id: { not: record.id },
          materialId: columns.materialId,
          courseReviewId: columns.courseReviewId,
          examExperienceId: columns.examExperienceId,
          eventId: columns.eventId,
          classifiedId: columns.classifiedId,
        },
        orderBy: { closedAt: 'desc' },
        select: {
          id: true,
          kind: true,
          decision: true,
          decisionReason: true,
          closedAt: true,
        },
      }),
    ]);

    const conflict =
      viewerId === target.authorId
        ? ('OWN_CONTENT' as const)
        : record.reports.some((report) => report.reporterId === viewerId)
          ? ('REPORTED' as const)
          : null;
    const now = new Date();
    const warnSuggested = target.isAnonymous
      ? false
      : await this.warnSuggested(target.authorId, viewerId, viewerRole, now);

    return {
      caseId: record.id,
      kind: record.kind,
      status: record.status,
      highPriority: record.highPriority,
      openedAt: record.openedAt,
      overdueHidden: isOverdueHidden(
        { publicationStatus: target.status, hiddenAt: target.hiddenAt },
        now,
      ),
      target: {
        type: target.type,
        id: target.id,
        status: target.status,
        label: target.label,
        subject: target.subject,
        isAnonymous: target.isAnonymous,
        ...target.content,
      },
      reports: record.reports.map((report) => ({
        reason: report.reason,
        explanation: report.explanation,
        createdAt: report.createdAt,
        qualifiedReporter: isQualifiedReporter(report.reporter, now),
      })),
      author: author ?? { hidden: true as const },
      history: history.map((entry) => ({
        caseId: entry.id,
        kind: entry.kind,
        decision: entry.decision,
        decisionReason: entry.decisionReason,
        closedAt: entry.closedAt,
      })),
      viewer: { canDecide: conflict === null, conflict },
      warnSuggested,
    };
  }

  /** Where to read a material caso's file: the staged copy or the published one. */
  async materialFile(caseId: string, viewer: Actor) {
    await assertCaseInScope(this.prisma, viewer, caseId);
    const record = await this.prisma.moderationCase.findUnique({
      where: { id: caseId },
      select: {
        material: {
          select: {
            stagedFilePath: true,
            driveDownloadUrl: true,
            fileUrl: true,
          },
        },
      },
    });
    const material = record?.material;
    if (!material) throw new NotFoundException('El caso no tiene un archivo');
    if (material.stagedFilePath) return { localPath: material.stagedFilePath };
    if (material.driveDownloadUrl)
      return { redirectUrl: material.driveDownloadUrl };
    return {
      localPath: path.join(
        process.cwd(),
        'public',
        'uploads',
        'materials',
        path.basename(material.fileUrl),
      ),
    };
  }

  /**
   * «Advertir también» is preselected when this retiro would call for an
   * advertencia. Only that flag leaves the server, never the author's record. Never
   * on anonymous content: the flag would say something about the hidden author.
   */
  private async warnSuggested(
    authorId: string,
    viewerId: string,
    viewerRole: Role,
    now: Date,
  ) {
    const authorHistory =
      (
        await loadHistories(this.prisma, [authorId], {
          anonymous: anonymousHistoryFor(viewerRole),
        })
      ).get(authorId) ?? emptyHistory();
    const authorRole = await this.prisma.user.findUnique({
      where: { id: authorId },
      select: { id: true, role: true },
    });
    const mayWarn =
      !authorRole ||
      canSanction({ id: viewerId, role: viewerRole }, authorRole, 'WARN')
        .allowed;
    return (
      mayWarn &&
      suggestedStep(
        { ...authorHistory, retiros: [...authorHistory.retiros, now] },
        now,
      ) === 'WARNING'
    );
  }

  /** «Ver autor» shows everything: that look is recorded. */
  async authorSummary(
    authorId: string,
    options: { anonymous?: AnonymousHistory } = {},
  ) {
    const [user, publishedMaterials, removalsLast90Days] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: authorId },
        select: {
          id: true,
          username: true,
          displayName: true,
          createdAt: true,
        },
      }),
      this.prisma.material.count({
        where: {
          authorId,
          publicationStatus: 'PUBLISHED',
          isDeleted: false,
        },
      }),
      this.removalsLast90Days(authorId, options.anonymous ?? 'include'),
    ]);
    if (!user) return null;
    return {
      hidden: false as const,
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      accountCreatedAt: user.createdAt,
      publishedMaterials,
      removalsLast90Days,
    };
  }

  private async removalsLast90Days(
    authorId: string,
    anonymous: AnonymousHistory,
  ) {
    const where = {
      action: 'REMOVED' as const,
      targetUserId: authorId,
      createdAt: { gte: new Date(Date.now() - REMOVAL_WINDOW_MS) },
    };
    if (anonymous === 'include') {
      return this.prisma.moderationEvent.count({ where });
    }
    const events = await this.prisma.moderationEvent.findMany({
      where,
      select: { courseReviewId: true, examExperienceId: true },
    });
    const ids = (key: 'courseReviewId' | 'examExperienceId') =>
      events.flatMap((event) => (event[key] ? [event[key]] : []));
    const [reviews, exams] = await Promise.all([
      this.prisma.courseReview.findMany({
        where: { id: { in: ids('courseReviewId') }, isAnonymous: true },
        select: { id: true },
      }),
      this.prisma.examExperience.findMany({
        where: { id: { in: ids('examExperienceId') }, isAnonymous: true },
        select: { id: true },
      }),
    ]);
    const hidden = new Set([...reviews, ...exams].map((row) => row.id));
    return events.filter(
      (event) =>
        !hidden.has(event.courseReviewId ?? '') &&
        !hidden.has(event.examExperienceId ?? ''),
    ).length;
  }

  /** Writes AUTO_UNHIDDEN_OVERDUE the first time an overdue hidden caso is seen. */
  private async recordOverdue(
    caseId: string,
    target: { type: ModerationTargetType; id: string },
  ) {
    const existing = await this.prisma.moderationEvent.findFirst({
      where: { caseId, action: 'AUTO_UNHIDDEN_OVERDUE' },
      select: { id: true },
    });
    if (existing) return;
    await this.prisma.moderationEvent.create({
      data: {
        actorId: null,
        action: 'AUTO_UNHIDDEN_OVERDUE',
        ...targetColumns(target),
        caseId,
        reason: 'Oculto más de 7 días sin revisión: vuelve a verse',
      },
    });
  }
}
