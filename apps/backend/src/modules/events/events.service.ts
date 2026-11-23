import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import type { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { PublicationPolicy } from '../moderation/publication-policy.service';
import {
  type EventPriorReviewReason,
  eventPriorReviewReason,
} from '../moderation/rules';
import type { CreateEventDto, EventDateDto } from './dto/create-event.dto';
import { EventImageService } from './event-image.service';
import {
  jujuyDateTimeLabel,
  normalizeEventTitle,
  usesUrlShortener,
} from './event-rules';

// openspec events/publishing «Automatic checks before publishing an evento».
const DAILY_CREATION_LIMIT = 5;
const CREATION_WINDOW_MS = 24 * 3_600_000;

const eventSelect = {
  id: true,
  authorId: true,
  facultyId: true,
  title: true,
  description: true,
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

/**
 * When an evento is created, each fecha starts in the future and less than one
 * year away. Edits may keep fechas that already passed, so this is not in the DTO.
 */
function newFechaProblems(dates: EventDateDto[], now: Date) {
  const yearAway = new Date(now);
  yearAway.setUTCFullYear(yearAway.getUTCFullYear() + 1);
  return dates.flatMap(({ startsAt }, index) => {
    const start = new Date(startsAt).getTime();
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

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: EventImageService,
    private readonly publicationPolicy: PublicationPolicy,
  ) {}

  async create(
    authorId: string,
    dto: CreateEventDto,
    files: Express.Multer.File[] = [],
    now = new Date(),
  ) {
    const problems = newFechaProblems(dto.dates, now);
    if (problems.length > 0) throw new BadRequestException(problems);
    await this.assertFacultyExists(dto.facultyId);

    const id = randomUUID();
    const images = await this.images.prepare(id, files);

    // Every check runs after validation and before any flyer is written.
    const normalizedTitle = normalizeEventTitle(dto.title);
    await this.assertCreationLimit(authorId, now);
    await this.assertNotDuplicate(authorId, normalizedTitle, dto.dates);
    const reason = await this.priorReviewFor(authorId, dto, now);

    const event = await this.images.saveWith(images, async (tx) => {
      const created = await tx.event.create({
        data: {
          id,
          authorId,
          facultyId: dto.facultyId,
          title: dto.title,
          normalizedTitle,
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
          status: reason ? 'PENDING_REVIEW' : 'PUBLISHED',
          reviewReason: reason,
          dates: {
            create: dto.dates.map(({ startsAt, endsAt }) => ({
              startsAt: new Date(startsAt),
              endsAt: endsAt ? new Date(endsAt) : null,
            })),
          },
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
      }
      return created;
    });

    return reason
      ? { event, outcome: 'PENDING_REVIEW' as const, reason }
      : { event, outcome: 'PUBLISHED' as const, reason: null };
  }

  /** 5 creations per rolling 24 hours, whatever happened to them since. */
  private async assertCreationLimit(authorId: string, now: Date) {
    const since = new Date(now.getTime() - CREATION_WINDOW_MS);
    const recent = await this.prisma.event.findMany({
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

  /** Same author, title and first fecha as a live evento of theirs. */
  private async assertNotDuplicate(
    authorId: string,
    normalizedTitle: string,
    dates: EventDateDto[],
  ) {
    const firstStart = Math.min(
      ...dates.map(({ startsAt }) => new Date(startsAt).getTime()),
    );
    const candidates = await this.prisma.event.findMany({
      where: {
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

  private async priorReviewFor(
    authorId: string,
    dto: CreateEventDto,
    now: Date,
  ): Promise<EventPriorReviewReason | null> {
    const [shared, removedEvents] = await Promise.all([
      this.publicationPolicy.priorReviewFor(authorId, now),
      this.prisma.event.count({ where: { authorId, status: 'REMOVED' } }),
    ]);
    const usesShortener = [dto.onlineUrl, dto.registrationUrl].some(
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
