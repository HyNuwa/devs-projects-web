import { Injectable } from '@nestjs/common';

import type {
  ModerationDecision,
  ModerationTargetType,
  PublicationStatus,
} from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { isUpcomingFecha } from '../events/event-rules';
import { canAppeal } from '../moderation/sanction-rules';

export type Submission = {
  resourceType?: string | null;
  type: ModerationTargetType;
  id: string;
  title: string;
  /** Null for eventos, which belong to a facultad rather than a materia. */
  subject: { id: string; code: string | null; name: string } | null;
  isAnonymous: boolean;
  status: PublicationStatus;
  /** The latest reason moderation wrote for the author; never who decided. */
  reason: string | null;
  statusChangedAt: Date;
  createdAt: Date;
  canResubmit: boolean;
  /** For `Retirado`: whether it can still be appealed, and the appeal's answer. */
  retiro: {
    caseId: string;
    decidedAt: Date;
    appealable: boolean;
    appealDeadline: Date | null;
    appeal: {
      status: string;
      answer: string | null;
      answeredAt: Date | null;
    } | null;
  } | null;
  /** Only for eventos: the start of the first fecha still upcoming, and Me interesa. */
  event: { firstUpcomingAt: Date | null; interestCount: number } | null;
  classified?: { intent: string; availability: string; expiresAt: Date };
};

const subjectSelect = { select: { id: true, code: true, name: true } } as const;
const statusSelect = {
  publicationStatus: true,
  authorFacingReason: true,
  statusChangedAt: true,
  createdAt: true,
  subject: subjectSelect,
} as const;
/** The decisions that change a contribution's publication status. */
const STATUS_DECISIONS: ModerationDecision[] = [
  'REJECT',
  'REMOVE',
  'APPROVE',
  'RESTORE',
];

/** What happened to each of the signed-in author's contributions (Mis envíos). */
@Injectable()
export class SubmissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<Submission[]> {
    const now = new Date();
    const [materials, reviews, exams, events, retiros, classifieds] =
      await Promise.all([
        this.prisma.material.findMany({
          where: { authorId: userId, isDeleted: false },
          select: {
            id: true,
            title: true,
            resourceType: true,
            ...statusSelect,
          },
        }),
        this.prisma.courseReview.findMany({
          where: { userId },
          select: { id: true, isAnonymous: true, ...statusSelect },
        }),
        this.prisma.examExperience.findMany({
          where: { userId },
          select: { id: true, isAnonymous: true, ...statusSelect },
        }),
        this.prisma.event.findMany({
          where: { authorId: userId, deletedAt: null },
          select: {
            id: true,
            title: true,
            status: true,
            reviewReason: true,
            interestCount: true,
            createdAt: true,
            updatedAt: true,
            dates: {
              select: { startsAt: true, endsAt: true },
              orderBy: { startsAt: 'asc' },
            },
            // The casos that changed its status; never who decided them.
            moderationCases: {
              where: {
                OR: [
                  { kind: 'PRIOR_REVIEW' },
                  { status: 'CLOSED', decision: { in: STATUS_DECISIONS } },
                ],
              },
              orderBy: { closedAt: { sort: 'desc', nulls: 'last' } },
              select: {
                kind: true,
                decision: true,
                openedAt: true,
                closedAt: true,
                revertedAt: true,
                decisionReason: true,
              },
            },
          },
        }),
        this.prisma.moderationCase.findMany({
          where: {
            targetAuthorId: userId,
            decision: 'REMOVE',
            revertedAt: null,
          },
          orderBy: { closedAt: 'desc' },
          select: {
            id: true,
            closedAt: true,
            materialId: true,
            courseReviewId: true,
            examExperienceId: true,
            eventId: true,
            classifiedId: true,
            // Never the reviewer: authors do not see who answered.
            appeal: {
              select: { status: true, answer: true, answeredAt: true },
            },
          },
        }),
        this.prisma.classifiedNotice.findMany({
          where: { authorId: userId, deletedAt: null },
          select: {
            id: true,
            title: true,
            intent: true,
            status: true,
            reviewReason: true,
            availability: true,
            expiresAt: true,
            createdAt: true,
            updatedAt: true,
            moderationCases: {
              where: {
                OR: [
                  { kind: 'PRIOR_REVIEW' },
                  { status: 'CLOSED', decision: { in: STATUS_DECISIONS } },
                ],
              },
              orderBy: { closedAt: { sort: 'desc', nulls: 'last' } },
              select: {
                kind: true,
                decision: true,
                openedAt: true,
                closedAt: true,
                revertedAt: true,
                decisionReason: true,
              },
            },
          },
        }),
      ]);
    // The latest retiro of each contribution.
    const retiroByContent = new Map<string, (typeof retiros)[number]>();
    for (const retiro of retiros) {
      const contentId =
        retiro.materialId ??
        retiro.courseReviewId ??
        retiro.examExperienceId ??
        retiro.eventId ??
        retiro.classifiedId;
      if (contentId && !retiroByContent.has(contentId)) {
        retiroByContent.set(contentId, retiro);
      }
    }
    const retiroFor = (
      id: string,
      status: PublicationStatus,
    ): Submission['retiro'] => {
      const retiro = retiroByContent.get(id);
      if (status !== 'REMOVED' || !retiro?.closedAt) return null;
      const appeal = canAppeal(
        {
          target: {
            kind: 'CASE',
            decision: 'REMOVE',
            decidedAt: retiro.closedAt,
            revertedAt: null,
          },
          isOwner: true,
          alreadyAppealed: retiro.appeal !== null,
        },
        now,
      );
      return {
        caseId: retiro.id,
        decidedAt: retiro.closedAt,
        appealable: appeal.allowed,
        appealDeadline: appeal.allowed ? appeal.deadline : null,
        appeal: retiro.appeal,
      };
    };

    const toSubmission = (
      type: ModerationTargetType,
      entry: (typeof materials)[number] | (typeof reviews)[number],
      title: string,
      isAnonymous: boolean,
    ): Submission => ({
      type,
      id: entry.id,
      title,
      subject: entry.subject,
      ...('resourceType' in entry ? { resourceType: entry.resourceType } : {}),
      isAnonymous,
      status: entry.publicationStatus,
      reason: entry.authorFacingReason,
      statusChangedAt: entry.statusChangedAt,
      createdAt: entry.createdAt,
      canResubmit: entry.publicationStatus === 'REJECTED',
      retiro: retiroFor(entry.id, entry.publicationStatus),
      event: null,
    });

    const eventSubmission = (event: (typeof events)[number]): Submission => {
      const cases = event.moderationCases;
      // Eventos have no status_changed_at column. Their status changed when a
      // revisión previa opened, when a caso closed with a REJECT, REMOVE, APPROVE
      // or RESTORE decision, and when a retiro was undone (a restore or an
      // accepted appeal sets revertedAt instead of closing a new caso). The
      // latest of these is the change time; without any, the last write.
      const changes = cases.flatMap((c) => [
        ...(c.kind === 'PRIOR_REVIEW' ? [c.openedAt] : []),
        ...(c.closedAt && c.decision && STATUS_DECISIONS.includes(c.decision)
          ? [c.closedAt]
          : []),
        ...(c.revertedAt ? [c.revertedAt] : []),
      ]);
      const statusChangedAt = changes.reduce(
        (latest, at) => (at > latest ? at : latest),
        changes[0] ?? event.updatedAt,
      );
      // A rejected or retired evento shows the reason of the latest caso that
      // did it; `cases` come newest first.
      const decided =
        event.status === 'REJECTED'
          ? 'REJECT'
          : event.status === 'REMOVED'
            ? 'REMOVE'
            : null;
      const reason =
        event.status === 'PENDING_REVIEW'
          ? event.reviewReason
          : decided
            ? (cases.find((c) => c.decision === decided)?.decisionReason ??
              null)
            : null;
      const firstUpcoming = event.dates.find((fecha) =>
        isUpcomingFecha(fecha, now),
      );
      return {
        type: 'EVENT',
        id: event.id,
        title: event.title,
        subject: null,
        isAnonymous: false,
        status: event.status,
        reason,
        statusChangedAt,
        createdAt: event.createdAt,
        canResubmit: false,
        retiro: retiroFor(event.id, event.status),
        event: {
          firstUpcomingAt: firstUpcoming?.startsAt ?? null,
          interestCount: event.interestCount,
        },
      };
    };

    return [
      ...materials.map((material) =>
        toSubmission('MATERIAL', material, material.title, false),
      ),
      ...reviews.map((review) =>
        toSubmission(
          'COURSE_REVIEW',
          review,
          'Reseña de cursada',
          review.isAnonymous,
        ),
      ),
      ...exams.map((exam) =>
        toSubmission(
          'EXAM_EXPERIENCE',
          exam,
          'Experiencia de final',
          exam.isAnonymous,
        ),
      ),
      ...events.map(eventSubmission),
      ...classifieds.map((notice): Submission => {
        const {
          id,
          title,
          status,
          createdAt,
          moderationCases,
          intent,
          availability,
          expiresAt,
        } = notice;
        const decided =
          status === 'REJECTED'
            ? 'REJECT'
            : status === 'REMOVED'
              ? 'REMOVE'
              : null;
        const lastDecision =
          decided && moderationCases.find((c) => c.decision === decided);
        const changes = moderationCases.flatMap((entry) => [
          ...(entry.kind === 'PRIOR_REVIEW' ? [entry.openedAt] : []),
          ...(entry.closedAt ? [entry.closedAt] : []),
          ...(entry.revertedAt ? [entry.revertedAt] : []),
        ]);
        return {
          type: 'CLASSIFIED',
          id,
          title,
          status,
          createdAt,
          subject: null,
          isAnonymous: false,
          reason:
            status === 'PENDING_REVIEW'
              ? notice.reviewReason
              : lastDecision
                ? lastDecision.decisionReason
                : null,
          statusChangedAt: changes.reduce(
            (latest, at) => (at > latest ? at : latest),
            changes[0] ?? notice.updatedAt,
          ),
          canResubmit: status === 'REJECTED',
          retiro: retiroFor(id, status),
          event: null,
          classified: { intent, availability, expiresAt },
        };
      }),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}
