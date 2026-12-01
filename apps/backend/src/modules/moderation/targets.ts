import type {
  ModerationTargetType,
  Prisma,
  PublicationStatus,
} from '../../generated/prisma';
import type { ModerationTarget } from './publication-policy.service';

export type TargetSnapshot = {
  authorId: string;
  publicationStatus: PublicationStatus;
  hiddenAt: Date | null;
  isAnonymous: boolean;
  label: string;
  /**
   * The materia of a material, reseña or experiencia; undefined for an evento,
   * so Prisma lookups that only run for materials keep their `string` type.
   */
  subjectId: string | undefined;
  /** The facultad of an evento; null for content that has a materia. */
  facultyId: string | null;
  reportable?: boolean;
};

type Client = Prisma.TransactionClient;

export async function lockClassifiedNotice(tx: Client, id: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}::uuid::text, 0))`;
  await tx.$queryRaw`SELECT id FROM classified_notices WHERE id = ${id}::uuid FOR UPDATE`;
}

/** Loads what moderation needs to know about a material, reseña, experiencia or evento. */
export async function loadTarget(
  client: Client,
  target: ModerationTarget,
): Promise<TargetSnapshot | null> {
  switch (target.type) {
    case 'MATERIAL': {
      const material = await client.material.findUnique({
        where: { id: target.id },
        select: {
          authorId: true,
          title: true,
          subjectId: true,
          isDeleted: true,
          publicationStatus: true,
          hiddenAt: true,
        },
      });
      if (!material || material.isDeleted) return null;
      return {
        authorId: material.authorId,
        publicationStatus: material.publicationStatus,
        hiddenAt: material.hiddenAt,
        isAnonymous: false,
        label: material.title,
        subjectId: material.subjectId,
        facultyId: null,
      };
    }
    case 'COURSE_REVIEW': {
      const review = await client.courseReview.findUnique({
        where: { id: target.id },
        select: {
          userId: true,
          subjectId: true,
          isAnonymous: true,
          publicationStatus: true,
          hiddenAt: true,
        },
      });
      return review && { ...entrySnapshot(review), label: 'Reseña de cursada' };
    }
    case 'EXAM_EXPERIENCE': {
      const exam = await client.examExperience.findUnique({
        where: { id: target.id },
        select: {
          userId: true,
          subjectId: true,
          isAnonymous: true,
          publicationStatus: true,
          hiddenAt: true,
        },
      });
      return exam && { ...entrySnapshot(exam), label: 'Experiencia de final' };
    }
    case 'CLASSIFIED': {
      const notice = await client.classifiedNotice.findUnique({
        where: { id: target.id },
        select: {
          authorId: true,
          facultyId: true,
          title: true,
          status: true,
          hiddenAt: true,
          deletedAt: true,
          availability: true,
          expiresAt: true,
        },
      });
      if (!notice || notice.deletedAt) return null;
      return {
        authorId: notice.authorId,
        publicationStatus: notice.status,
        hiddenAt: notice.hiddenAt,
        isAnonymous: false,
        label: notice.title,
        subjectId: undefined,
        facultyId: notice.facultyId,
        reportable:
          notice.availability === 'ACTIVE' &&
          notice.expiresAt.getTime() > Date.now(),
      };
    }
    case 'EVENT': {
      const event = await client.event.findUnique({
        where: { id: target.id },
        select: {
          authorId: true,
          facultyId: true,
          status: true,
          hiddenAt: true,
          deletedAt: true,
        },
      });
      if (!event || event.deletedAt) return null;
      return {
        authorId: event.authorId,
        publicationStatus: event.status,
        hiddenAt: event.hiddenAt,
        isAnonymous: false,
        label: 'Evento',
        subjectId: undefined,
        facultyId: event.facultyId,
      };
    }
  }
}

function entrySnapshot(entry: {
  userId: string;
  subjectId: string;
  isAnonymous: boolean;
  publicationStatus: PublicationStatus;
  hiddenAt: Date | null;
}) {
  return {
    authorId: entry.userId,
    subjectId: entry.subjectId,
    isAnonymous: entry.isAnonymous,
    publicationStatus: entry.publicationStatus,
    hiddenAt: entry.hiddenAt,
    facultyId: null,
  };
}

type StatusChange = {
  publicationStatus: PublicationStatus;
  statusChangedAt: Date;
  hiddenAt?: Date | null;
  authorFacingReason?: string | null;
};

/**
 * An evento keeps its status in `status` and has no `status_changed_at` or
 * `author_facing_reason`: both are dropped, and Mis envíos reads an evento's
 * change time and reason from its casos instead.
 */
function eventStatus({ publicationStatus, hiddenAt }: StatusChange) {
  return { status: publicationStatus, hiddenAt };
}

/** Writes a publication status change on the right model. */
export async function updateTargetStatus(
  client: Client,
  target: ModerationTarget,
  data: StatusChange,
) {
  switch (target.type) {
    case 'MATERIAL':
      return client.material.update({ where: { id: target.id }, data });
    case 'COURSE_REVIEW':
      return client.courseReview.update({ where: { id: target.id }, data });
    case 'EXAM_EXPERIENCE':
      return client.examExperience.update({ where: { id: target.id }, data });
    case 'EVENT':
      return client.event.update({
        where: { id: target.id },
        data: eventStatus(data),
      });
    case 'CLASSIFIED':
      return client.classifiedNotice.update({
        where: { id: target.id },
        data: eventStatus(data),
      });
  }
}

/**
 * Writes a status change only while the content is still in `from`, so a
 * concurrent decision that got there first makes this one a no-op.
 * Returns whether the row changed.
 */
export async function updateTargetStatusFrom(
  client: Client,
  target: ModerationTarget,
  from: PublicationStatus,
  data: StatusChange,
): Promise<boolean> {
  const where = { id: target.id, publicationStatus: from };
  switch (target.type) {
    case 'MATERIAL':
      return (await client.material.updateMany({ where, data })).count > 0;
    case 'COURSE_REVIEW':
      return (await client.courseReview.updateMany({ where, data })).count > 0;
    case 'EXAM_EXPERIENCE':
      return (
        (await client.examExperience.updateMany({ where, data })).count > 0
      );
    case 'EVENT':
      return (
        (
          await client.event.updateMany({
            where: { id: target.id, status: from },
            data: eventStatus(data),
          })
        ).count > 0
      );
    case 'CLASSIFIED':
      return (
        (
          await client.classifiedNotice.updateMany({
            where: { id: target.id, status: from, deletedAt: null },
            data: eventStatus(data),
          })
        ).count > 0
      );
  }
}

/** The content columns of a caso or a history row, to select with `targetOf`. */
export const targetIdSelect = {
  targetType: true,
  materialId: true,
  courseReviewId: true,
  examExperienceId: true,
  eventId: true,
  classifiedId: true,
} as const;

/** The content a caso is about, from its content columns. */
export function targetOf(row: {
  targetType: ModerationTargetType;
  materialId: string | null;
  courseReviewId: string | null;
  examExperienceId: string | null;
  eventId: string | null;
  classifiedId?: string | null;
}): ModerationTarget {
  return {
    type: row.targetType,
    id: (row.materialId ??
      row.courseReviewId ??
      row.examExperienceId ??
      row.eventId ??
      row.classifiedId)!,
  };
}

/** The `where` that finds rows pointing at a target (casos, reportes). */
export function targetWhere(target: ModerationTarget) {
  switch (target.type) {
    case 'MATERIAL':
      return { materialId: target.id };
    case 'COURSE_REVIEW':
      return { courseReviewId: target.id };
    case 'EXAM_EXPERIENCE':
      return { examExperienceId: target.id };
    case 'EVENT':
      return { eventId: target.id };
    case 'CLASSIFIED':
      return { classifiedId: target.id };
  }
}
