import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { accountWhere, appealWhere, narrow, scopeOf } from './scope';

import type { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { anonymousHistoryFor } from './escalera-history';
import {
  canReview,
  isAnonymousCase,
  isAppealAboutAnonymousContent,
} from './sanction-rules';
import type { Actor } from './sanctions.service';

const appealSelect = {
  id: true,
  kind: true,
  status: true,
  createdAt: true,
  explanation: true,
  answer: true,
  answeredAt: true,
  decidedById: true,
  appellant: { select: { id: true, role: true, username: true } },
  case: {
    select: {
      id: true,
      closedAt: true,
      decisionReason: true,
      targetType: true,
      materialId: true,
      courseReviewId: true,
      examExperienceId: true,
      eventId: true,
      classifiedId: true,
      material: { select: { title: true } },
      event: { select: { title: true } },
      classified: { select: { title: true } },
      courseReview: { select: { isAnonymous: true, comment: true } },
      examExperience: {
        select: { isAnonymous: true, comment: true, topics: true },
      },
    },
  },
  sanction: {
    select: {
      type: true,
      reason: true,
      startsAt: true,
      endsAt: true,
      case: {
        select: {
          courseReview: { select: { isAnonymous: true } },
          examExperience: { select: { isAnonymous: true } },
        },
      },
    },
  },
} satisfies Prisma.AppealSelect;

type AppealRow = Prisma.AppealGetPayload<{ select: typeof appealSelect }>;

const TARGET_LABEL = {
  MATERIAL: null,
  COURSE_REVIEW: 'Reseña de cursada',
  EXAM_EXPERIENCE: 'Experiencia de final',
  EVENT: 'Evento',
  CLASSIFIED: 'Aviso',
} as const;

/**
 * The Apelaciones tab (openspec moderation/appeals): appeals the viewer may
 * answer, plus, read-only for a moderator, those only admins answer because the
 * appellant is staff or the content is anonymous (hiding them would reveal the
 * appellant's role). Anonymous appellants stay «Autor oculto».
 */
@Injectable()
export class AppealsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(viewer: Actor, facultyId?: string) {
    const rows = await this.prisma.appeal.findMany({
      where: { status: 'PENDING', ...(await this.inScope(viewer, facultyId)) },
      orderBy: { createdAt: 'asc' },
      take: 200,
      select: appealSelect,
    });
    const visible = rows
      .map((row) => ({ row, access: access(viewer, row) }))
      .filter(({ access }) => access !== null);
    const deciders = await this.usernames(
      visible.map(({ row }) => row.decidedById),
    );
    return visible.map(({ row, access }) => ({
      ...summary(viewer, row, deciders),
      canAnswer: access === 'answer',
    }));
  }

  async detail(viewer: Actor, appealId: string) {
    // An appeal outside the viewer's facultades answers like a missing one.
    const row = await this.prisma.appeal.findFirst({
      where: { id: appealId, ...(await this.inScope(viewer)) },
      select: appealSelect,
    });
    if (!row) throw new NotFoundException('Apelación no encontrada');
    const allowed = access(viewer, row);
    if (!allowed) {
      throw new ForbiddenException('No podés ver esta apelación');
    }
    const deciders = await this.usernames([row.decidedById]);
    if (allowed === 'read') {
      // «La resuelve un admin»: what was decided, not what the appellant wrote.
      return {
        ...summary(viewer, row, deciders),
        status: row.status,
        canAnswer: false,
      };
    }
    const anonymous = isAnonymousRetiro(row);
    return {
      ...summary(viewer, row, deciders),
      status: row.status,
      explanation: row.explanation,
      answer: row.answer,
      answeredAt: row.answeredAt,
      canAnswer: row.status === 'PENDING' && allowed === 'answer',
      content:
        row.kind === 'RETIRO' && row.case
          ? {
              caseId: row.case.id,
              type: row.case.targetType,
              label: label(row),
              comment:
                row.case.courseReview?.comment ??
                row.case.examExperience?.comment ??
                null,
              topics: row.case.examExperience?.topics ?? [],
              anonymous,
            }
          : null,
    };
  }

  /** Appeals within the viewer's alcance de moderación (openspec moderation/scope). */
  async inScope(viewer: Actor, facultyId?: string) {
    const scope = narrow(await scopeOf(this.prisma, viewer), facultyId);
    return appealWhere(scope, await accountWhere(this.prisma, scope));
  }

  private async usernames(ids: string[]) {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, username: true },
    });
    return new Map(users.map((user) => [user.id, user.username]));
  }
}

function access(viewer: Actor, row: AppealRow): 'answer' | 'read' | null {
  const appeal = {
    appellant: row.appellant,
    decidedById: row.decidedById,
    suspension: row.sanction?.type === 'SUSPENSION',
    anonymousContent: isAppealAboutAnonymousContent(row),
  };
  if (canReview(viewer, appeal)) return 'answer';
  // Refused only for the appellant's role or because the content is anonymous:
  // the same check as if a USER appealed signed content, so every such appeal
  // looks the same. Own decisions and suspensiones stay out, as for any appellant.
  if (
    viewer.role === 'MODERATOR' &&
    canReview(viewer, {
      ...appeal,
      appellant: { ...row.appellant, role: 'USER' },
      anonymousContent: false,
    })
  ) {
    return 'read';
  }
  return null;
}

function isAnonymousRetiro(row: AppealRow) {
  return row.kind === 'RETIRO' && isAnonymousCase(row.case);
}

function label(row: AppealRow) {
  if (row.case) {
    return (
      row.case.material?.title ??
      row.case.event?.title ??
      row.case.classified?.title ??
      TARGET_LABEL[row.case.targetType] ??
      ''
    );
  }
  return null;
}

function summary(viewer: Actor, row: AppealRow, deciders: Map<string, string>) {
  // The author of an anonymous retiro is never linked to it. A sanción is on an
  // account: an admin sees who appeals it, but a moderator does not when it came
  // from an anonymous caso, since the appellant would name the caso's author.
  const anonymousCase =
    row.kind === 'SANCTION' && isAnonymousCase(row.sanction?.case);
  const hidden =
    isAnonymousRetiro(row) ||
    (anonymousCase && anonymousHistoryFor(viewer.role) === 'exclude');
  return {
    id: row.id,
    kind: row.kind,
    createdAt: row.createdAt,
    appellant: hidden
      ? { hidden: true, username: null }
      : { hidden: false, username: row.appellant.username },
    decidedBy: { username: deciders.get(row.decidedById) ?? null },
    decision:
      row.kind === 'RETIRO' && row.case
        ? {
            kind: 'RETIRO' as const,
            label: label(row),
            reason: row.case.decisionReason,
            decidedAt: row.case.closedAt,
          }
        : {
            kind: 'SANCTION' as const,
            type: row.sanction?.type ?? null,
            reason: row.sanction?.reason ?? null,
            decidedAt: row.sanction?.startsAt ?? null,
            endsAt: row.sanction?.endsAt ?? null,
            anonymousCase,
          },
  };
}
