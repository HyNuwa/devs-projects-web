import { randomUUID } from 'node:crypto';

import type {
  EventAudience,
  EventCategory,
  EventModality,
  PublicationStatus,
} from '../../src/generated/prisma';
import { normalizeEventTitle } from '../../src/modules/events/event-rules';
import type { PrismaService } from '../../src/prisma/prisma.service';
import { createUser } from '../support/e2e-app';

export type Faculty = { id: string; name: string; shortName: string };
export type SeedFecha = { startsAt: Date; endsAt?: Date | null };
export type SeedEventOptions = {
  /** Another author than the fixtures' one. */
  authorId?: string;
  /** By default a unique «Evento …» title. */
  title?: string;
  description?: string;
  dates?: SeedFecha[];
  category?: EventCategory;
  audience?: EventAudience;
  modality?: EventModality;
  place?: string | null;
  onlineUrl?: string | null;
  registrationUrl?: string | null;
  capacity?: number | null;
  isFree?: boolean;
  priceNote?: string | null;
  status?: PublicationStatus;
  reviewReason?: string | null;
  hiddenAt?: Date;
  deletedAt?: Date;
  /** The denormalized Me interesa count, written as is. */
  interestCount?: number;
  /** Image paths by position; position 0 is the cover. */
  images?: string[];
};
export type SeededEvent = {
  id: string;
  title: string;
  updatedAt: Date;
  dates: { id: string; startsAt: Date; endsAt: Date | null }[];
};

/** The entry of an evento's fecha, as the listing, the Destacado and the calendar answer it. */
export type EventEntry = {
  eventId: string;
  dateId: string;
  startsAt: string;
  endsAt: string | null;
  title: string;
  category: string;
  faculty: Faculty;
  cover: string | null;
  modality: string;
  place: string | null;
  interestCount: number;
  isFree: boolean;
  nearby: boolean;
};

/**
 * Eventos written straight to the e2e database. The database keeps the rows of
 * every earlier run, so each probe works in facultades of its own, created in a
 * university of its own.
 */
export async function eventFixtures(prisma: PrismaService) {
  const author = await createUser(prisma);
  const { id: universityId } = await prisma.university.create({
    data: {
      name: `Universidad eventos ${randomUUID().slice(0, 8)}`,
      shortName: `UE${randomUUID().slice(0, 8)}`,
    },
    select: { id: true },
  });

  async function newFaculty(key = 'F'): Promise<Faculty> {
    const suffix = randomUUID().slice(0, 8);
    return prisma.faculty.create({
      data: {
        universityId,
        name: `Facultad ${key} ${suffix}`,
        shortName: `${key}${suffix}`,
      },
      select: { id: true, name: true, shortName: true },
    });
  }

  /** An account with one carrera in each of `faculties`. */
  async function studentOf(...faculties: Faculty[]) {
    const user = await createUser(prisma);
    for (const faculty of faculties) {
      const code = `L${randomUUID().slice(0, 8)}`;
      const career = await prisma.career.create({
        data: {
          status: 'PUBLISHED',
          facultyId: faculty.id,
          name: `Carrera ${code}`,
          code,
          studyPlans: { create: [{ name: 'Plan', code, duration: 5 }] },
        },
        select: { studyPlans: { select: { id: true } } },
      });
      await prisma.userStudyPlan.create({
        data: { userId: user.id, studyPlanId: career.studyPlans[0].id },
      });
    }
    return user;
  }

  /** A public evento, by default with one fecha in 7 days. */
  async function seedEvent(
    faculty: Faculty,
    options: SeedEventOptions = {},
  ): Promise<SeededEvent> {
    const {
      title = `Evento ${randomUUID().slice(0, 8)}`,
      dates = [{ startsAt: new Date(Date.now() + 7 * 86_400_000) }],
      images = [],
      ...extra
    } = options;
    return prisma.event.create({
      data: {
        authorId: author.id,
        facultyId: faculty.id,
        title,
        normalizedTitle: normalizeEventTitle(title),
        description: 'Una descripción de evento con el largo que pide el DTO.',
        category: 'TALK',
        audience: 'UNIVERSITY',
        modality: 'IN_PERSON',
        place: 'Aula 15',
        ...extra,
        dates: {
          create: dates.map(({ startsAt, endsAt }) => ({
            startsAt,
            endsAt: endsAt ?? null,
          })),
        },
        images: {
          create: images.map((path, position) => ({ position, path })),
        },
      },
      select: {
        id: true,
        title: true,
        updatedAt: true,
        dates: {
          select: { id: true, startsAt: true, endsAt: true },
          orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        },
      },
    });
  }

  const saveAll = (userId: string, events: SeededEvent[]) =>
    prisma.eventSave.createMany({
      data: events.map(({ id }) => ({ eventId: id, userId })),
    });

  /** A real Me interesa row; the count on the evento is seeded separately. */
  const markInterest = (userId: string, event: SeededEvent) =>
    prisma.eventInterest.create({ data: { eventId: event.id, userId } });

  return { author, newFaculty, studentOf, seedEvent, saveAll, markInterest };
}
