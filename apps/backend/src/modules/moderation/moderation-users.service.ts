import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { accountWhere, assertAccountInScope, scopeOf } from './scope';
import { requireFaculties, setModeratorFaculties } from './scope-assignment';

import type { Prisma, Role } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { ESCALERA_WINDOW_DAYS, suggestedStep } from './escalera';
import {
  type AnonymousHistory,
  anonymousHistoryFor,
  emptyHistory,
  type EscaleraHistory,
  loadHistories,
  SIGNED_CASE,
  SIGNED_SANCTION,
} from './escalera-history';
import { canSanction, type SanctionAction } from './sanction-rules';
import { type Actor, isSuspended } from './sanctions.service';
import { TrustService } from '../trust/trust.service';
import { MODERATE_LEVEL, MODERATE_MIN_MONTHS } from '../trust/privileges';

const DAY_MS = 24 * 60 * 60 * 1000;
const LIST_LIMIT = 50;
const MIN_RESOLVED_REPORTS = 5;
const ADMIN_ROLES: ReadonlySet<Role> = new Set(['ADMIN', 'SUPERADMIN']);

export type UsersFilter =
  'suggested' | 'sanctioned' | 'prior-review' | 'eligible';

/**
 * Casos whose content is not anonymous. Casos about anonymous entries never appear
 * in an account's file: linking them requires «Ver autor» from the caso.
 */
const NOT_ANONYMOUS = SIGNED_CASE;

const accountSelect = {
  id: true,
  username: true,
  email: true,
  role: true,
  createdAt: true,
  emailVerified: true,
  isBanned: true,
  bannedUntil: true,
  mutedUntil: true,
  // An active plan first, then a finished one (enum order: ACTIVE, COMPLETED).
  studyPlans: {
    where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    take: 1,
    select: {
      studyPlan: {
        select: {
          career: {
            select: {
              name: true,
              faculty: {
                select: {
                  shortName: true,
                  university: { select: { shortName: true } },
                },
              },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.UserSelect;

type Account = Prisma.UserGetPayload<{ select: typeof accountSelect }>;

/** The Usuarios tab (openspec moderation/sanctions, «Usuarios tab»). */
@Injectable()
export class ModerationUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly trust: TrustService,
  ) {}

  /**
   * For a MODERATOR nothing here depends on retiros of anonymous content or on
   * sanciones from casos about it: not the list, its filters, the counts, the
   * status, the paso sugerido nor the timeline. ADMIN and SUPERADMIN see them.
   */
  async list(viewer: Actor, input: { filter?: UsersFilter; q?: string }) {
    const isAdmin = ADMIN_ROLES.has(viewer.role);
    // Eligibility counts retiros of anonymous content: admins only.
    if (input.filter === 'eligible' && !isAdmin) {
      throw new ForbiddenException('Solo un administrador ve la elegibilidad.');
    }
    const now = new Date();
    const anonymous = anonymousHistoryFor(viewer.role);
    const q = input.q?.trim();
    // A moderator's accounts narrow every query before its limit, so accounts of
    // other facultades never crowd out the ones they can see.
    const scope = await scopeOf(this.prisma, viewer);
    const visible = await accountWhere(this.prisma, scope);
    const visibleIds =
      scope === 'ALL'
        ? undefined
        : (
            await this.prisma.user.findMany({
              where: visible,
              select: { id: true },
            })
          ).map((user) => user.id);
    // A search looks at every account first, then the filter applies within it,
    // so no match is lost to the candidate limit.
    const within = q ? await this.searchIds(q, visibleIds) : visibleIds;
    const ids =
      q && !input.filter
        ? (within ?? [])
        : await this.candidateIds(input.filter, now, anonymous, within);
    // Alphabetical, never by the latest retiro: that order would point at the
    // author of an anonymous entry just retired.
    const accounts = await this.prisma.user.findMany({
      where: {
        AND: [
          {
            id: { in: ids },
            ...(q ? { username: { contains: q, mode: 'insensitive' } } : {}),
          },
          visible,
        ],
      },
      orderBy: { username: 'asc' },
      select: accountSelect,
    });
    const histories = await loadHistories(
      this.prisma,
      accounts.map((account) => account.id),
      { anonymous },
    );
    const listed = accounts
      .map((account) => {
        const history = histories.get(account.id) ?? emptyHistory();
        return {
          ...basics(account, now),
          status: statusOf(account, history, now),
          suggestedStep: suggestedStep(history, now),
        };
      })
      .filter(
        (user) =>
          (input.filter ?? (q ? undefined : 'suggested')) !== 'suggested' ||
          user.suggestedStep !== 'NONE',
      );
    // Eligibility costs a few queries per account: only for the page shown,
    // and one account at a time so the pool is never flooded.
    const eligibleFilter = input.filter === 'eligible';
    const page = eligibleFilter ? listed : listed.slice(0, LIST_LIMIT);
    const eligibility = isAdmin
      ? await this.eligibility(page.map((user) => user.id))
      : null;
    const users = page
      .filter((user) => !eligibleFilter || eligibility?.get(user.id))
      .slice(0, LIST_LIMIT)
      .map((user) =>
        eligibility
          ? { ...user, eligible: eligibility.get(user.id) ?? false }
          : user,
      );
    return {
      users,
      proposals: ADMIN_ROLES.has(viewer.role) ? await this.proposals() : null,
    };
  }

  async file(viewer: Actor, userId: string) {
    await assertAccountInScope(this.prisma, viewer, userId);
    const now = new Date();
    const since = new Date(now.getTime() - ESCALERA_WINDOW_DAYS * DAY_MS);
    const account = await this.prisma.user.findUnique({
      where: { id: userId },
      select: accountSelect,
    });
    if (!account) throw new NotFoundException('Cuenta no encontrada');
    const anonymous = anonymousHistoryFor(viewer.role);

    const [
      history,
      published,
      reports,
      openCases,
      closedCases,
      sanctions,
      dismissed,
      proposal,
    ] = await Promise.all([
      loadHistories(this.prisma, [userId], { anonymous }).then(
        (map) => map.get(userId) ?? emptyHistory(),
      ),
      this.publishedCount(userId, anonymous),
      this.prisma.report.groupBy({
        by: ['status'],
        where: {
          reporterId: userId,
          status: { in: ['CONFIRMED', 'DISMISSED'] },
        },
        _count: { _all: true },
      }),
      this.prisma.moderationCase.findMany({
        where: { targetAuthorId: userId, status: 'OPEN', ...NOT_ANONYMOUS },
        select: { id: true, kind: true, openedAt: true, ...caseLabelSelect },
      }),
      this.prisma.moderationCase.findMany({
        where: { targetAuthorId: userId, status: 'CLOSED', ...NOT_ANONYMOUS },
        orderBy: { closedAt: 'desc' },
        take: 30,
        select: {
          id: true,
          decision: true,
          closedAt: true,
          revertedAt: true,
          ...caseLabelSelect,
        },
      }),
      this.prisma.sanction.findMany({
        where: {
          userId,
          ...(anonymous === 'exclude' ? SIGNED_SANCTION : {}),
        },
        orderBy: { startsAt: 'desc' },
        take: 30,
        select: {
          type: true,
          reason: true,
          startsAt: true,
          endsAt: true,
          liftedAt: true,
          voidedAt: true,
          caseId: true,
          case: {
            select: {
              courseReview: { select: { isAnonymous: true } },
              examExperience: { select: { isAnonymous: true } },
            },
          },
        },
      }),
      this.prisma.report.findMany({
        where: { reporterId: userId, status: 'DISMISSED' },
        orderBy: { resolvedAt: 'desc' },
        take: 20,
        select: { reason: true, createdAt: true, resolvedAt: true },
      }),
      this.prisma.suspensionProposal.findFirst({
        where: { userId, status: 'PENDING' },
        select: { id: true, reason: true, durationDays: true, createdAt: true },
      }),
    ]);

    const confirmed =
      reports.find((row) => row.status === 'CONFIRMED')?._count._all ?? 0;
    const dismissedCount =
      reports.find((row) => row.status === 'DISMISSED')?._count._all ?? 0;
    const resolved = confirmed + dismissedCount;
    const reportedOpen = openCases.filter((c) => c.kind === 'REPORTS');

    const timeline = [
      ...closedCases.map((c) => ({
        type: 'CASE' as const,
        date: c.closedAt,
        decision: c.decision,
        reverted: c.revertedAt !== null,
        label: caseLabel(c),
        caseId: c.id,
      })),
      ...sanctions.map((s) => {
        const anonymousCase = Boolean(
          s.case?.courseReview?.isAnonymous ||
          s.case?.examExperience?.isAnonymous,
        );
        return {
          type: 'SANCTION' as const,
          kind: s.type,
          reason: s.reason,
          date: s.startsAt,
          until: s.endsAt,
          lifted: s.liftedAt !== null,
          voided: s.voidedAt !== null,
          ...(anonymousCase
            ? { anonymousCase: true }
            : s.caseId
              ? { caseId: s.caseId }
              : {}),
        };
      }),
      ...dismissed.map((r) => ({
        type: 'REPORT_DISMISSED' as const,
        date: r.resolvedAt ?? r.createdAt,
        reason: r.reason,
      })),
      {
        type: 'ACCOUNT_CREATED' as const,
        date: account.createdAt,
        emailVerified: account.emailVerified,
      },
    ].sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));

    return {
      ...basics(account, now),
      role: account.role,
      emailMasked: maskEmail(account.email),
      status: statusOf(account, history, now),
      counts: {
        published,
        retiros90d: history.retiros.filter(
          (date) => date.getTime() >= since.getTime(),
        ).length,
      },
      resolvedReports: resolved,
      reportPrecision:
        resolved >= MIN_RESOLVED_REPORTS ? confirmed / resolved : null,
      suggestedStep: suggestedStep(history, now),
      // «Paso sugerido si se retira»: only for casos the viewer may link.
      nextStepIfRetired:
        reportedOpen.length > 0
          ? suggestedStep(
              { ...history, retiros: [...history.retiros, now] },
              now,
            )
          : null,
      openCases: openCases.map((c) => ({
        caseId: c.id,
        kind: c.kind,
        openedAt: c.openedAt,
        label: caseLabel(c),
      })),
      pendingProposal: proposal,
      timeline,
      actions: allowedActions(viewer, account, proposal !== null, now),
      // Eligibility counts retiros of anonymous content: admins only.
      ...(ADMIN_ROLES.has(viewer.role)
        ? {
            eligible: await this.trust.isEligibleToModerate(account.id),
            canPromote: account.role === 'USER' && account.id !== viewer.id,
            ...(await this.facultiesForAdmin(account.id, account.role)),
          }
        : {}),
    };
  }

  /**
   * For admins only (openspec moderation/scope): the facultades a moderator
   * covers, and those of the account's carreras to preselect when promoting.
   */
  private async facultiesForAdmin(userId: string, role: string) {
    const [plans, scopes] = await Promise.all([
      this.prisma.userStudyPlan.findMany({
        where: { userId },
        select: {
          studyPlan: { select: { career: { select: { facultyId: true } } } },
        },
      }),
      role === 'MODERATOR'
        ? this.prisma.moderatorScope.findMany({
            where: { userId },
            orderBy: { faculty: { name: 'asc' } },
            select: {
              faculty: {
                select: {
                  id: true,
                  name: true,
                  shortName: true,
                  university: { select: { shortName: true } },
                },
              },
            },
          })
        : null,
    ]);
    return {
      careerFacultyIds: [
        ...new Set(plans.map((plan) => plan.studyPlan.career.facultyId)),
      ],
      moderatorFaculties: scopes ? scopes.map((scope) => scope.faculty) : null,
    };
  }

  /**
   * «Hacer moderador»: an admin makes a USER account a MODERATOR. Only that
   * change, recorded in the moderation history.
   */
  async promote(viewer: Actor, userId: string, facultyIds?: string[]) {
    const faculties = requireFaculties(facultyIds);
    return this.prisma.$transaction(async (tx) => {
      const [account] = await tx.$queryRaw<{ role: string }[]>`
        SELECT "role"::text AS "role" FROM "users" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      if (!account) throw new NotFoundException('Cuenta no encontrada');
      if (account.role !== 'USER') {
        throw new ConflictException(
          'Solo se puede hacer moderadora a una cuenta de estudiante.',
        );
      }
      await tx.user.update({
        where: { id: userId },
        data: { role: 'MODERATOR' },
      });
      await tx.moderationEvent.create({
        data: {
          actorId: viewer.id,
          action: 'ROLE_CHANGED',
          targetUserId: userId,
          metadata: { from: 'USER', to: 'MODERATOR' },
        },
      });
      const covered = await setModeratorFaculties(tx, {
        actorId: viewer.id,
        userId,
        facultyIds: faculties,
      });
      return { role: 'MODERATOR' as const, facultyIds: covered };
    });
  }

  /** Replaces the facultades of a MODERATOR (admins only, from the account file). */
  async setFaculties(viewer: Actor, userId: string, facultyIds: string[]) {
    return this.prisma.$transaction(async (tx) => {
      const [account] = await tx.$queryRaw<{ role: string }[]>`
        SELECT "role"::text AS "role" FROM "users" WHERE "id" = ${userId}::uuid FOR UPDATE`;
      if (!account) throw new NotFoundException('Cuenta no encontrada');
      if (account.role !== 'MODERATOR') {
        throw new ConflictException(
          'Solo una cuenta moderadora tiene facultades asignadas.',
        );
      }
      return {
        facultyIds: await setModeratorFaculties(tx, {
          actorId: viewer.id,
          userId,
          facultyIds,
        }),
      };
    });
  }

  /** Eligibility of each account, for admins (openspec reputation/trust-privileges). */
  private async eligibility(ids: string[]) {
    const eligible = new Map<string, boolean>();
    for (const id of ids) {
      eligible.set(id, await this.trust.isEligibleToModerate(id));
    }
    return eligible;
  }

  private async searchIds(q: string, among?: string[]): Promise<string[]> {
    const found = await this.prisma.user.findMany({
      where: {
        username: { contains: q, mode: 'insensitive' },
        ...(among ? { id: { in: among } } : {}),
      },
      orderBy: { username: 'asc' },
      take: LIST_LIMIT,
      select: { id: true },
    });
    return found.map((user) => user.id);
  }

  private async candidateIds(
    filter: UsersFilter | undefined,
    now: Date,
    anonymous: AnonymousHistory,
    within?: string[],
  ): Promise<string[]> {
    const since = new Date(now.getTime() - ESCALERA_WINDOW_DAYS * DAY_MS);
    const users = within ? { in: within } : undefined;
    const exclude = anonymous === 'exclude';
    if (filter === 'sanctioned') {
      const [restricted, recent] = await Promise.all([
        this.prisma.user.findMany({
          where: {
            id: users,
            OR: [{ isBanned: true }, { mutedUntil: { gt: now } }],
          },
          take: LIST_LIMIT,
          select: { id: true },
        }),
        this.prisma.sanction.findMany({
          where: {
            userId: users,
            voidedAt: null,
            startsAt: { gte: since },
            ...(exclude ? SIGNED_SANCTION : {}),
          },
          distinct: ['userId'],
          take: LIST_LIMIT,
          select: { userId: true },
        }),
      ]);
      return [
        ...new Set([
          ...recent.map((row) => row.userId),
          ...restricted.map((user) => user.id),
        ]),
      ];
    }
    if (filter === 'eligible') {
      // Only students with the nivel and age can qualify; the rest is checked per account.
      const oldEnough = new Date(now);
      oldEnough.setUTCMonth(oldEnough.getUTCMonth() - MODERATE_MIN_MONTHS);
      const candidates = await this.prisma.user.findMany({
        where: {
          id: users,
          role: 'USER',
          maxLevel: { gte: MODERATE_LEVEL },
          createdAt: { lte: oldEnough },
        },
        // Newest first, so the cap keeps a stable, recent slice.
        orderBy: { createdAt: 'desc' },
        take: 200,
        select: { id: true },
      });
      return candidates.map((user) => user.id);
    }
    if (filter === 'prior-review') {
      const cases = await this.prisma.moderationCase.findMany({
        where: {
          kind: 'PRIOR_REVIEW',
          status: 'OPEN',
          targetAuthorId: users ?? { not: null },
          ...NOT_ANONYMOUS,
        },
        distinct: ['targetAuthorId'],
        take: LIST_LIMIT,
        select: { targetAuthorId: true },
      });
      return cases.map((c) => c.targetAuthorId!);
    }
    // «Con sugerencias»: accounts with a recent retiro, filtered by their step.
    const cases = await this.prisma.moderationCase.findMany({
      where: {
        decision: 'REMOVE',
        revertedAt: null,
        closedAt: { gte: since },
        targetAuthorId: users ?? { not: null },
        ...(exclude ? SIGNED_CASE : {}),
      },
      distinct: ['targetAuthorId'],
      take: 200,
      select: { targetAuthorId: true },
    });
    return cases.map((c) => c.targetAuthorId!);
  }

  /** For MODERATOR only signed reseñas and experiencias count. */
  private async publishedCount(userId: string, anonymous: AnonymousHistory) {
    const signed = anonymous === 'exclude' ? { isAnonymous: false } : {};
    const [materials, reviews, exams] = await Promise.all([
      this.prisma.material.count({
        where: {
          authorId: userId,
          publicationStatus: 'PUBLISHED',
          isDeleted: false,
        },
      }),
      this.prisma.courseReview.count({
        where: { userId, publicationStatus: 'PUBLISHED', ...signed },
      }),
      this.prisma.examExperience.count({
        where: { userId, publicationStatus: 'PUBLISHED', ...signed },
      }),
    ]);
    return materials + reviews + exams;
  }

  private async proposals() {
    const rows = await this.prisma.suspensionProposal.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: LIST_LIMIT,
      select: {
        id: true,
        reason: true,
        durationDays: true,
        createdAt: true,
        proposedById: true,
        user: { select: { id: true, username: true } },
      },
    });
    const proposers = await this.prisma.user.findMany({
      where: { id: { in: rows.map((row) => row.proposedById) } },
      select: { id: true, username: true },
    });
    const names = new Map(proposers.map((user) => [user.id, user.username]));
    return rows.map(({ proposedById, ...row }) => ({
      ...row,
      proposedBy: { username: names.get(proposedById) ?? null },
    }));
  }
}

const caseLabelSelect = {
  targetType: true,
  material: { select: { title: true } },
  event: { select: { title: true } },
  classified: { select: { title: true } },
} as const;

function caseLabel(c: {
  targetType: string;
  material: { title: string } | null;
  event: { title: string } | null;
  classified: { title: string } | null;
}) {
  if (c.material) return c.material.title;
  if (c.event) return c.event.title;
  if (c.classified) return c.classified.title;
  if (c.targetType === 'CLASSIFIED') return 'Aviso';
  if (c.targetType === 'EVENT') return 'Evento';
  return c.targetType === 'COURSE_REVIEW'
    ? 'Reseña de cursada'
    : 'Experiencia de final';
}

/** «Ingeniería Informática · FI (UNJU)», from the plan `accountSelect` picked. */
function careerLabel(account: Account) {
  const career = account.studyPlans[0]?.studyPlan.career;
  if (!career) return null;
  const { faculty } = career;
  return `${career.name} · ${faculty.shortName} (${faculty.university.shortName})`;
}

function basics(account: Account, now: Date) {
  return {
    id: account.id,
    username: account.username,
    career: careerLabel(account),
    createdAt: account.createdAt,
    accountAgeDays: Math.floor(
      (now.getTime() - account.createdAt.getTime()) / DAY_MS,
    ),
    emailVerified: account.emailVerified,
  };
}

function statusOf(account: Account, history: EscaleraHistory, now: Date) {
  if (isSuspended(account, now)) {
    return { kind: 'SUSPENDED' as const, until: account.bannedUntil };
  }
  if (account.mutedUntil && account.mutedUntil.getTime() > now.getTime()) {
    return { kind: 'MUTED' as const, until: account.mutedUntil };
  }
  const warnedUntil = history.lastWarning
    ? new Date(history.lastWarning.getTime() + ESCALERA_WINDOW_DAYS * DAY_MS)
    : null;
  if (warnedUntil && warnedUntil.getTime() > now.getTime()) {
    return { kind: 'WARNED' as const, until: warnedUntil };
  }
  return { kind: 'ACTIVE' as const, until: null };
}

function allowedActions(
  viewer: Actor,
  account: Account,
  hasProposal: boolean,
  now: Date,
): SanctionAction[] {
  const suspended = isSuspended(account, now);
  const muted =
    account.mutedUntil !== null && account.mutedUntil.getTime() > now.getTime();
  const candidates: SanctionAction[] = [
    'WARN',
    ...(muted ? (['UNMUTE'] as const) : (['MUTE'] as const)),
    ...(suspended
      ? (['LIFT_SUSPENSION'] as const)
      : (['PROPOSE_SUSPENSION', 'SUSPEND'] as const)),
    ...(hasProposal ? (['DECIDE_PROPOSAL'] as const) : []),
  ];
  return candidates.filter(
    (action) => canSanction(viewer, account, action).allowed,
  );
}

/** `juan@gmail.com` → `j••••@gmail.com`. */
export function maskEmail(email: string) {
  const [local, domain] = email.split('@');
  return `${local.slice(0, 1)}••••@${domain ?? ''}`;
}
