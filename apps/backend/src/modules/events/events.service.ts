import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { normalizeTags, tagSelect } from '../../common/tags/publication-tags';

import type { Prisma, PublicationStatus } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { ContributionPoints } from '../ranking/contribution-points';
import { PublicationPolicy } from '../moderation/publication-policy.service';
import {
  type EventPriorReviewReason,
  eventPriorReviewReason,
} from '../moderation/rules';
import type { CreateEventDto, EventDateDto } from './dto/create-event.dto';
import type { UpdateEventDto } from './dto/update-event.dto';
import { EventImageService } from './event-image.service';
import {
  type Fecha,
  jujuyDateTimeLabel,
  normalizeEventTitle,
  usesUrlShortener,
} from './event-rules';
import { assertCanPublishFor } from './organizers.service';

// openspec events/publishing «Automatic checks before publishing an evento».
const DAILY_CREATION_LIMIT = 5;
const CREATION_WINDOW_MS = 24 * 3_600_000;

/** A retired evento goes through an appeal; a rejected one is corrected by editing. */
const REMOVED_NOT_EDITABLE_MESSAGE =
  'Este evento fue retirado y no se puede editar. Si no estás de acuerdo, podés apelar el retiro.';

const eventSelect = {
  id: true,
  authorId: true,
  facultyId: true,
  title: true,
  description: true,
  tags: tagSelect,
  category: true,
  audience: true,
  modality: true,
  place: true,
  onlineUrl: true,
  registrationUrl: true,
  capacity: true,
  isFree: true,
  priceNote: true,
  status: true,
  interestCount: true,
  createdAt: true,
  updatedAt: true,
  dates: {
    select: { id: true, startsAt: true, endsAt: true },
    orderBy: { startsAt: 'asc' },
  },
  images: {
    select: { position: true, path: true },
    orderBy: { position: 'asc' },
  },
} satisfies Prisma.EventSelect;

const instant = (value: string | null | undefined) =>
  value ? new Date(value).getTime() : null;

/**
 * Each fecha starts in the future and less than one year away. Edits may keep,
 * unchanged, a fecha in `started` (one the evento has that already started), so
 * this is not in the DTO.
 */
function fechaProblems(
  dates: EventDateDto[],
  now: Date,
  started: Fecha[] = [],
) {
  const yearAway = new Date(now);
  yearAway.setUTCFullYear(yearAway.getUTCFullYear() + 1);
  return dates.flatMap(({ startsAt, endsAt }, index) => {
    const start = new Date(startsAt).getTime();
    const kept = started.some(
      (fecha) =>
        fecha.startsAt.getTime() === start &&
        (fecha.endsAt?.getTime() ?? null) === instant(endsAt),
    );
    if (kept) return [];
    const field = `dates.${index}.startsAt`;
    if (start <= now.getTime()) {
      return [`${field}: la fecha ${index + 1} tiene que empezar en el futuro`];
    }
    if (start >= yearAway.getTime()) {
      return [
        `${field}: la fecha ${index + 1} tiene que empezar dentro del próximo año`,
      ];
    }
    return [];
  });
}

/** The editable fields of an evento, as stored; an edit replaces them all. */
function eventFields(dto: CreateEventDto) {
  return {
    facultyId: dto.facultyId,
    title: dto.title,
    normalizedTitle: normalizeEventTitle(dto.title),
    description: dto.description,
    category: dto.category,
    audience: dto.audience,
    modality: dto.modality,
    place: dto.place ?? null,
    onlineUrl: dto.onlineUrl ?? null,
    registrationUrl: dto.registrationUrl ?? null,
    capacity: dto.capacity ?? null,
    isFree: dto.isFree ?? false,
    priceNote: dto.priceNote ?? null,
  };
}

const dateRows = (dates: EventDateDto[]) =>
  dates.map(({ startsAt, endsAt }) => ({
    startsAt: new Date(startsAt),
    endsAt: endsAt ? new Date(endsAt) : null,
  }));

type DateRow = ReturnType<typeof dateRows>[number];

/**
 * Design 1: a stored fecha with the same start and end as an incoming one
 * keeps its id, so a shared `?date=` link keeps selecting it. Each stored fecha
 * matches one incoming fecha at most.
 */
function diffDates(stored: (DateRow & { id: string })[], incoming: DateRow[]) {
  const unmatched = [...stored];
  const created = incoming.filter(({ startsAt, endsAt }) => {
    const index = unmatched.findIndex(
      (fecha) =>
        fecha.startsAt.getTime() === startsAt.getTime() &&
        (fecha.endsAt?.getTime() ?? null) === (endsAt?.getTime() ?? null),
    );
    if (index === -1) return true;
    unmatched.splice(index, 1);
    return false;
  });
  return { removed: unmatched.map(({ id: dateId }) => dateId), created };
}

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: EventImageService,
    private readonly publicationPolicy: PublicationPolicy,
    private readonly points: ContributionPoints,
  ) {}

  async create(
    authorId: string,
    dto: CreateEventDto,
    files: Express.Multer.File[] = [],
    now = new Date(),
  ) {
    const tags = normalizeTags(dto.tags);
    const problems = fechaProblems(dto.dates, now);
    if (problems.length > 0) throw new BadRequestException(problems);
    await this.assertFacultyExists(dto.facultyId);
    const fields = eventFields(dto);
    // Unlocked pre-checks, so a refused request decodes no flyer; the locked
    // ones below still decide parallel requests.
    await this.assertCreationLimit(this.prisma, authorId, now);
    await this.assertNotDuplicate(
      this.prisma,
      authorId,
      fields.normalizedTitle,
      dto.dates,
    );

    const id = randomUUID();
    const images = await this.images.prepare(id, files);

    const reason = await this.priorReviewFor(
      authorId,
      [dto.onlineUrl, dto.registrationUrl, ...tags.map(({ label }) => label)],
      now,
    );

    // Every check runs after validation and before any flyer is written, under
    // the author's lock: parallel requests cannot pass the limit or the
    // duplicate check together. A refusal discards the prepared flyers.
    const event = await this.images.saveWith(images, async (tx) => {
      await this.lockAuthor(tx, authorId);
      if (dto.organizationId) {
        await assertCanPublishFor(tx, dto.organizationId, authorId);
      }
      await this.assertCreationLimit(tx, authorId, now);
      await this.assertNotDuplicate(
        tx,
        authorId,
        fields.normalizedTitle,
        dto.dates,
      );
      const created = await tx.event.create({
        data: {
          id,
          authorId,
          ...fields,
          organizationId: dto.organizationId,
          status: reason ? 'PENDING_REVIEW' : 'PUBLISHED',
          reviewReason: reason,
          tags: { create: tags },
          dates: { create: dateRows(dto.dates) },
          images: {
            create: images.map(({ position, path }) => ({ position, path })),
          },
        },
        select: eventSelect,
      });
      if (reason) {
        await this.publicationPolicy.openPriorReview(
          tx,
          { type: 'EVENT', id },
          authorId,
          reason,
          created.title,
        );
      } else {
        await this.points.published(tx, {
          type: 'EVENT',
          id,
          authorId,
          isAnonymous: false,
        });
      }
      return created;
    });

    return reason
      ? { event, outcome: 'PENDING_REVIEW' as const, reason }
      : { event, outcome: 'PUBLISHED' as const, reason: null };
  }

  /**
   * openspec events/publishing «Editing an evento»: the same rules as publishing,
   * except that fechas which already started may stay, and the creation limit
   * does not apply. Images sent replace the whole set; none keeps it. Saving an
   * edit of a rejected evento resubmits it (CONTEXT.md «Rechazo en revisión
   * previa»): it goes back to revisión previa with a new caso.
   */
  async update(
    authorId: string,
    id: string,
    dto: UpdateEventDto,
    files: Express.Multer.File[] = [],
    now = new Date(),
  ) {
    const tags = dto.tags === undefined ? undefined : normalizeTags(dto.tags);
    const current = await this.findOwnEvent(authorId, id, 'editar');
    if (current.status === 'REMOVED') {
      throw new ConflictException({
        code: 'EVENT_NOT_EDITABLE',
        message: REMOVED_NOT_EDITABLE_MESSAGE,
      });
    }
    const resubmits = current.status === 'REJECTED';
    if (dto.removeImages && files.length > 0) {
      throw new BadRequestException([
        'removeImages: no podés quitar las imágenes y subir otras a la vez',
      ]);
    }
    const started = current.dates.filter(
      ({ startsAt }) => startsAt.getTime() <= now.getTime(),
    );
    const problems = fechaProblems(dto.dates, now, started);
    if (problems.length > 0) throw new BadRequestException(problems);
    await this.assertFacultyExists(dto.facultyId);

    const fields = eventFields(dto);
    // A published evento goes back only for a link it did not have.
    const known = [current.onlineUrl, current.registrationUrl];
    const reason = resubmits
      ? ('RESUBMITTED' as const)
      : current.status === 'PUBLISHED'
        ? await this.priorReviewFor(
            authorId,
            [
              dto.onlineUrl,
              dto.registrationUrl,
              ...(tags ?? []).map(({ label }) => label),
            ].filter((url) => url !== undefined && !known.includes(url)),
            now,
          )
        : null;

    const persist = async (tx: Prisma.TransactionClient) => {
      await this.lockAuthor(tx, authorId);
      const checksReports = reason !== null && !resubmits;
      if (checksReports) {
        // Same lock as ReportsService.file, taken before the row as it does: a
        // report filed now waits for this.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 0))`;
      }
      // A parallel edit may have changed the status read above (a rejected
      // evento resubmitted twice would open two casos).
      const status = await this.lockEvent(tx, id);
      if (status !== current.status) {
        throw new ConflictException({
          code: 'EVENT_CHANGED',
          message:
            'El evento cambió mientras lo editabas. Recargá la página y probá de nuevo.',
        });
      }
      if (checksReports) {
        const reported = await tx.moderationCase.findFirst({
          where: { kind: 'REPORTS', status: 'OPEN', eventId: id },
          select: { id: true },
        });
        if (reported) {
          throw new ConflictException({
            code: 'EVENT_UNDER_REPORT',
            message:
              'Este evento tiene reportes pendientes de revisión. Vas a poder hacer este cambio cuando moderación decida.',
          });
        }
      }
      await this.assertNotDuplicate(
        tx,
        authorId,
        fields.normalizedTitle,
        dto.dates,
        id,
      );
      const { removed, created } = diffDates(
        await tx.eventDate.findMany({
          where: { eventId: id },
          select: { id: true, startsAt: true, endsAt: true },
        }),
        dateRows(dto.dates),
      );
      await tx.event.update({
        where: { id },
        data: {
          ...fields,
          tags:
            tags === undefined ? undefined : { deleteMany: {}, create: tags },
          // A resubmission stores RESUBMITTED as its reason (design 3).
          ...(reason
            ? { status: 'PENDING_REVIEW' as const, reviewReason: reason }
            : {}),
          dates: { deleteMany: { id: { in: removed } }, create: created },
        },
      });
      if (reason) {
        await this.publicationPolicy.openPriorReview(
          tx,
          { type: 'EVENT', id },
          authorId,
          reason,
          fields.title,
          resubmits ? 'RESUBMITTED' : 'PRIOR_REVIEW_OPENED',
          current.status === 'PUBLISHED',
        );
      }
    };
    if (files.length > 0 || dto.removeImages) {
      // Before decoding the flyers; `persist` checks again under the lock.
      await this.assertNotDuplicate(
        this.prisma,
        authorId,
        fields.normalizedTitle,
        dto.dates,
        id,
      );
      await this.images.replace(id, files, persist);
    } else {
      await this.prisma.$transaction(persist);
    }

    const event = await this.prisma.event.findUniqueOrThrow({
      where: { id },
      select: eventSelect,
    });
    return reason
      ? { event, outcome: 'PENDING_REVIEW' as const, reason }
      : { event, outcome: 'UPDATED' as const, reason: null };
  }

  /**
   * What the author's edit form starts from: every editable field in the
   * `CreateEventDto` names, every fecha (the started ones too) and the flyers.
   * A retirado evento answers too; its status says it cannot be edited. It
   * reads and never writes.
   */
  async editable(authorId: string, id: string) {
    const event = await this.prisma.event.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        authorId: true,
        title: true,
        description: true,
        tags: tagSelect,
        category: true,
        facultyId: true,
        audience: true,
        modality: true,
        place: true,
        onlineUrl: true,
        registrationUrl: true,
        capacity: true,
        isFree: true,
        priceNote: true,
        dates: {
          select: { id: true, startsAt: true, endsAt: true },
          orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        },
        images: {
          select: { position: true, path: true },
          orderBy: { position: 'asc' },
        },
        status: true,
        reviewReason: true,
      },
    });
    if (!event) throw new NotFoundException('Evento no encontrado');
    const { authorId: owner, tags, ...fields } = event;
    if (owner !== authorId) {
      throw new ForbiddenException('Solo el autor puede editar este evento');
    }
    return tags.length ? { ...fields, tags } : fields;
  }

  /**
   * openspec events/publishing «Deleting an evento»: a soft delete, in any
   * status. The row, its fechas, flyers, marks, casos, reportes and history stay.
   */
  async remove(authorId: string, id: string, now = new Date()) {
    await this.findOwnEvent(authorId, id, 'eliminar');
    await this.prisma.$transaction(async (tx) => {
      await this.lockEvent(tx, id);
      await tx.event.update({ where: { id }, data: { deletedAt: now } });
      await this.points.withdrawn(tx, {
        type: 'EVENT',
        id,
        isAnonymous: false,
      });
    });
  }

  /** A deleted evento is not found; only its author may change it. */
  private async findOwnEvent(
    authorId: string,
    id: string,
    action: 'editar' | 'eliminar',
  ) {
    const event = await this.prisma.event.findFirst({
      where: { id, deletedAt: null },
      select: {
        authorId: true,
        status: true,
        onlineUrl: true,
        registrationUrl: true,
        dates: { select: { startsAt: true, endsAt: true } },
      },
    });
    if (!event) throw new NotFoundException('Evento no encontrado');
    if (event.authorId !== authorId) {
      throw new ForbiddenException(`Solo el autor puede ${action} este evento`);
    }
    return event;
  }

  /**
   * Locks the evento's row until `tx` ends and answers its status; a deleted
   * evento is not found. Moderation decisions take the same row lock, so they
   * and edits and deletes serialise (design 2).
   */
  private async lockEvent(tx: Prisma.TransactionClient, id: string) {
    const [row] = await tx.$queryRaw<
      { status: PublicationStatus; deletedAt: Date | null }[]
    >`
      SELECT "status"::text AS "status", "deleted_at" AS "deletedAt"
      FROM "events" WHERE "id" = ${id}::uuid FOR UPDATE`;
    if (!row || row.deletedAt) {
      throw new NotFoundException('Evento no encontrado');
    }
    return row.status;
  }

  /** Serialises the author's creations and edits until `tx` ends. */
  private async lockAuthor(tx: Prisma.TransactionClient, authorId: string) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`events:${authorId}`}))`;
  }

  /** 5 creations per rolling 24 hours, whatever happened to them since. */
  private async assertCreationLimit(
    tx: Prisma.TransactionClient,
    authorId: string,
    now: Date,
  ) {
    const since = new Date(now.getTime() - CREATION_WINDOW_MS);
    const recent = await tx.event.findMany({
      where: { authorId, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: DAILY_CREATION_LIMIT,
      select: { createdAt: true },
    });
    if (recent.length >= DAILY_CREATION_LIMIT) {
      // A slot frees up when the oldest of these leaves the 24-hour window.
      const oldest = recent[DAILY_CREATION_LIMIT - 1].createdAt;
      const retryAt = new Date(oldest.getTime() + CREATION_WINDOW_MS);
      throw new HttpException(
        {
          code: 'EVENT_LIMIT',
          retryAt: retryAt.toISOString(),
          message: `Llegaste al límite de ${DAILY_CREATION_LIMIT} eventos por día. Podés volver a publicar desde el ${jujuyDateTimeLabel(retryAt)}.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Same author, title and first fecha as another live evento of theirs. */
  private async assertNotDuplicate(
    tx: Prisma.TransactionClient,
    authorId: string,
    normalizedTitle: string,
    dates: EventDateDto[],
    editedId?: string,
  ) {
    const firstStart = Math.min(
      ...dates.map(({ startsAt }) => new Date(startsAt).getTime()),
    );
    const candidates = await tx.event.findMany({
      where: {
        ...(editedId ? { id: { not: editedId } } : {}),
        authorId,
        normalizedTitle,
        deletedAt: null,
        status: { in: ['PUBLISHED', 'PENDING_REVIEW', 'HIDDEN'] },
      },
      select: {
        id: true,
        dates: {
          select: { startsAt: true },
          orderBy: { startsAt: 'asc' },
          take: 1,
        },
      },
    });
    const existing = candidates.find(
      (candidate) => candidate.dates[0]?.startsAt.getTime() === firstStart,
    );
    if (existing) {
      throw new ConflictException({
        code: 'DUPLICATE_EVENT',
        eventId: existing.id,
        message: 'Ya publicaste este evento para esa fecha',
      });
    }
  }

  /** Whether the account, or one of `links`, sends the evento to revisión previa. */
  private async priorReviewFor(
    authorId: string,
    links: (string | undefined)[],
    now: Date,
  ): Promise<EventPriorReviewReason | null> {
    const [shared, removedEvents] = await Promise.all([
      this.publicationPolicy.priorReviewFor(authorId, now),
      this.prisma.event.count({ where: { authorId, status: 'REMOVED' } }),
    ]);
    const usesShortener = links.some(
      (url) => url !== undefined && usesUrlShortener(url),
    );
    return eventPriorReviewReason(shared, { removedEvents, usesShortener });
  }

  private async assertFacultyExists(facultyId: string) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { id: facultyId },
      select: { id: true },
    });
    if (!faculty) {
      throw new BadRequestException([
        'facultyId: la facultad elegida no existe',
      ]);
    }
  }
}
