import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type {
  EventAudience,
  EventCategory,
  EventModality,
  PublicationStatus,
} from '../src/generated/prisma';
import {
  horarioOf,
  isUpcomingFecha,
  normalizeEventTitle,
  thisWeekRange,
  weekendRange,
} from '../src/modules/events/event-rules';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import { HIDDEN_REVIEW_WINDOW_DAYS } from '../src/modules/moderation/visibility';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createE2eApp,
  createUser,
  type E2eUser,
} from './support/e2e-app';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const PAGE_SIZE = 20;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR_MS);
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const shift = (instant: Date, ms: number) => new Date(instant.getTime() + ms);
const iso = (date: Date) => date.toISOString();

/**
 * Runs `probe` with the process clock, the server's included, fixed at `now`, so
 * a run that crosses Sunday 24:00 in Jujuy cannot move the week under it. The
 * instants are past ones: what these probes seed is never upcoming for others.
 */
async function at<T>(now: Date, probe: () => Promise<T>) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  try {
    return await probe();
  } finally {
    vi.useRealTimers();
  }
}
/** Wednesday 11 March 2026 at 12:00 in Jujuy (UTC-3). */
const WEDNESDAY_NOON = new Date('2026-03-11T15:00:00Z');
/** Sunday 15 March 2026 at 23:30 in Jujuy: half an hour before the week ends. */
const SUNDAY_LATE = new Date('2026-03-16T02:30:00Z');

type Faculty = { id: string; name: string; shortName: string };
type Fecha = { startsAt: Date; endsAt?: Date | null };
type SeedOptions = {
  dates?: Fecha[];
  category?: EventCategory;
  audience?: EventAudience;
  modality?: EventModality;
  place?: string | null;
  isFree?: boolean;
  status?: PublicationStatus;
  hiddenAt?: Date;
  deletedAt?: Date;
  interestCount?: number;
  /** Image paths by position; position 0 is the cover. */
  images?: string[];
};
type Seeded = {
  id: string;
  title: string;
  updatedAt: Date;
  dates: { id: string; startsAt: Date; endsAt: Date | null }[];
};
type Entry = {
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
type Page = { items: Entry[]; nextCursor: string | null };
type Params = Record<string, string | string[]>;

/**
 * `GET /events` (openspec events/discovery «Only public eventos are shown»,
 * «Eventos listing» and «Listing filters»). The e2e database keeps the eventos
 * of every earlier run, so each probe puts its eventos in a facultad of its own
 * and reads them as a viewer of that facultad, whose entries come first.
 */
describe('GET /events (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let author: E2eUser;
  let universityId: string;
  let fiUnju: Faculty;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    author = await createUser(prisma);
    ({ id: universityId } = await prisma.university.create({
      data: {
        name: `Universidad listado ${randomUUID().slice(0, 8)}`,
        shortName: `UL${randomUUID().slice(0, 8)}`,
      },
      select: { id: true },
    }));
    fiUnju = await prisma.faculty.findUniqueOrThrow({
      where: { id: FI_UNJU_FACULTY_ID },
      select: { id: true, name: true, shortName: true },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const api = () => request(app.getHttpServer());

  function get(params: Params = {}, viewer?: E2eUser) {
    const query = new URLSearchParams(
      Object.entries(params).flatMap(([key, value]) =>
        (Array.isArray(value) ? value : [value]).map((v) => [key, v]),
      ),
    ).toString();
    const call = api().get(`/api/v1/events${query ? `?${query}` : ''}`);
    return viewer ? call.set('Authorization', bearer(app, viewer)) : call;
  }

  async function list(params: Params = {}, viewer?: E2eUser) {
    const response = await get(params, viewer);
    expect(response.status).toBe(200);
    return response.body as Page;
  }

  /** Every page, following `nextCursor`. */
  async function walk(params: Params = {}, viewer?: E2eUser) {
    const entries: Entry[] = [];
    let cursor: string | null = null;
    for (let pages = 0; pages < 1000; pages += 1) {
      const page: Page = await list(
        cursor ? { ...params, cursor } : params,
        viewer,
      );
      expect(page.items.length).toBeLessThanOrEqual(PAGE_SIZE);
      entries.push(...page.items);
      if (!page.nextCursor) return entries;
      expect(page.items).toHaveLength(PAGE_SIZE);
      cursor = page.nextCursor;
    }
    throw new Error('the listing did not end');
  }

  /** The viewer-facultad entries, which come before every «Facultad cercana» one. */
  function ownSection(items: Entry[]) {
    const firstNearby = items.findIndex((entry) => entry.nearby);
    const own = firstNearby === -1 ? items : items.slice(0, firstNearby);
    expect(items.slice(own.length).every((entry) => entry.nearby)).toBe(true);
    return own;
  }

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

  /** A public evento written straight to the database, by default one fecha in 7 days. */
  async function seedEvent(
    faculty: Faculty,
    options: SeedOptions = {},
  ): Promise<Seeded> {
    const title = `Evento ${randomUUID().slice(0, 8)}`;
    const {
      dates = [{ startsAt: inDays(7) }],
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
        // Written last position first, so the order never comes from insertion.
        images: {
          create: images
            .map((path, position) => ({ position, path }))
            .reverse(),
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

  const dateIds = (...events: Seeded[]) =>
    events.flatMap((event) => event.dates.map((date) => date.id));
  const entryIds = (entries: Entry[]) => entries.map((entry) => entry.dateId);
  const saveAll = (viewer: E2eUser, events: Seeded[]) =>
    prisma.eventSave.createMany({
      data: events.map(({ id }) => ({ eventId: id, userId: viewer.id })),
    });

  describe('entries', () => {
    it('shows each entry with its listing fields only', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      const startsAt = inDays(2);
      const endsAt = shift(startsAt, 2 * HOUR_MS);
      const hybrid = await seedEvent(faculty, {
        dates: [{ startsAt, endsAt }],
        category: 'WORKSHOP',
        modality: 'HYBRID',
        place: 'Aula Magna',
        isFree: true,
        interestCount: 4,
        images: [
          '/uploads/events/x/0-cover.webp',
          '/uploads/events/x/1-back.webp',
        ],
      });
      const virtual = await seedEvent(faculty, {
        dates: [{ startsAt: inDays(3) }],
        modality: 'VIRTUAL',
        place: 'Aula 9',
      });

      const { items } = await list({}, viewer);

      expect(ownSection(items)).toEqual([
        {
          eventId: hybrid.id,
          dateId: hybrid.dates[0].id,
          startsAt: iso(startsAt),
          endsAt: iso(endsAt),
          title: hybrid.title,
          category: 'WORKSHOP',
          faculty,
          cover: '/uploads/events/x/0-cover.webp',
          modality: 'HYBRID',
          place: 'Aula Magna',
          interestCount: 4,
          isFree: true,
          nearby: false,
        },
        {
          eventId: virtual.id,
          dateId: virtual.dates[0].id,
          startsAt: iso(virtual.dates[0].startsAt),
          endsAt: null,
          title: virtual.title,
          category: 'TALK',
          faculty,
          cover: null,
          modality: 'VIRTUAL',
          place: null,
          interestCount: 0,
          isFree: false,
          nearby: false,
        },
      ]);
    });

    it('«Ciclo with three fechas»: one entry per upcoming fecha, in start order', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      const ciclo = await seedEvent(faculty, {
        dates: [
          { startsAt: inDays(40) },
          { startsAt: inDays(10) },
          { startsAt: inDays(70) },
        ],
      });

      const own = ownSection((await list({}, viewer)).items);

      expect(own.map((entry) => [entry.eventId, entry.dateId])).toEqual(
        ciclo.dates.map((date) => [ciclo.id, date.id]),
      );
      expect(own.map((entry) => entry.startsAt)).toEqual(
        ciclo.dates.map((date) => iso(date.startsAt)),
      );
    });

    it('«Past fecha»: an ended fecha, or one without an end that started 3 hours ago, is left out', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      await seedEvent(faculty, {
        dates: [{ startsAt: hoursAgo(26), endsAt: hoursAgo(24) }],
      });
      await seedEvent(faculty, { dates: [{ startsAt: hoursAgo(4) }] });
      const startedNoEnd = await seedEvent(faculty, {
        dates: [{ startsAt: hoursAgo(2) }],
      });
      const running = await seedEvent(faculty, {
        dates: [{ startsAt: hoursAgo(5), endsAt: inHours(1) }],
      });

      const own = ownSection((await list({}, viewer)).items);

      expect(entryIds(own)).toEqual(dateIds(running, startedNoEnd));
    });

    it('«Evento in revisión previa»: only public, undeleted eventos are listed', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      const published = await seedEvent(faculty, {
        dates: [{ startsAt: inDays(1) }],
      });
      for (const status of ['PENDING_REVIEW', 'REJECTED', 'REMOVED'] as const) {
        await seedEvent(faculty, { status, dates: [{ startsAt: inDays(2) }] });
      }
      await seedEvent(faculty, {
        status: 'HIDDEN',
        hiddenAt: hoursAgo(1),
        dates: [{ startsAt: inDays(3) }],
      });
      await seedEvent(faculty, {
        deletedAt: hoursAgo(1),
        dates: [{ startsAt: inDays(4) }],
      });
      // Hidden content nobody reviewed in 7 days is public again (shared rule).
      const overdueHidden = await seedEvent(faculty, {
        status: 'HIDDEN',
        hiddenAt: new Date(
          Date.now() - (HIDDEN_REVIEW_WINDOW_DAYS + 1) * DAY_MS,
        ),
        dates: [{ startsAt: inDays(5) }],
      });

      const own = ownSection((await list({}, viewer)).items);

      expect(entryIds(own)).toEqual(dateIds(published, overdueHidden));
    });

    it('can be browsed signed out, with no «Facultad cercana» chip', async () => {
      const { items } = await list();
      expect(items.every((entry) => entry.nearby === false)).toBe(true);
      const starts = items.map((entry) => entry.startsAt);
      expect(starts).toEqual([...starts].sort());
    });
  });

  describe('viewer facultad', () => {
    it('«Viewer from FI»: FI entries come first, and an FCE entry shows «Facultad cercana»', async () => {
      const fi = await newFaculty('FI');
      const fce = await newFaculty('FCE');
      const viewer = await studentOf(fi);
      const fceEvent = await seedEvent(fce, {
        dates: [{ startsAt: inDays(1) }],
      });
      const fiEvent = await seedEvent(fi, { dates: [{ startsAt: inDays(5) }] });

      const { items } = await list({}, viewer);
      expect(ownSection(items).map((entry) => entry.eventId)).toEqual([
        fiEvent.id,
      ]);

      await saveAll(viewer, [fceEvent, fiEvent]);
      const saved = await list({ saved: 'true' }, viewer);
      expect(saved.items.map((entry) => [entry.eventId, entry.nearby])).toEqual(
        [
          [fiEvent.id, false],
          [fceEvent.id, true],
        ],
      );
    });

    it('a viewer with carreras in two facultades gets both first', async () => {
      const first = await newFaculty();
      const second = await newFaculty();
      const viewer = await studentOf(first, second);
      const a = await seedEvent(first, { dates: [{ startsAt: inDays(6) }] });
      const b = await seedEvent(second, { dates: [{ startsAt: inDays(2) }] });

      const own = ownSection((await list({}, viewer)).items);

      expect(entryIds(own)).toEqual(dateIds(b, a));
    });

    it('takes the facultad from the device parameter when signed out', async () => {
      await seedEvent(fiUnju, { dates: [{ startsAt: inDays(1) }] });

      const { items } = await list({ faculty: fiUnju.id });

      expect(items.length).toBeGreaterThan(0);
      expect(items[0].faculty.id).toBe(fiUnju.id);
      ownSection(items);
      for (const entry of items) {
        expect(entry.nearby).toBe(entry.faculty.id !== fiUnju.id);
      }
    });

    it('takes a facultad of any universidad from the device parameter', async () => {
      const fiuba = await newFaculty('FIUBA');
      const event = await seedEvent(fiuba, {
        dates: [{ startsAt: inDays(5) }],
      });

      const own = ownSection((await list({ faculty: fiuba.id })).items);

      expect(entryIds(own)).toEqual(dateIds(event));
    });

    it('takes the device parameter for a signed-in viewer without carreras', async () => {
      const other = await newFaculty();
      const viewer = await createUser(prisma);
      const otherEvent = await seedEvent(other, {
        dates: [{ startsAt: inDays(1) }],
      });
      const fiEvent = await seedEvent(fiUnju, {
        dates: [{ startsAt: inDays(4) }],
      });
      await saveAll(viewer, [otherEvent, fiEvent]);

      const { items } = await list(
        { saved: 'true', faculty: fiUnju.id },
        viewer,
      );

      expect(items.map((entry) => [entry.eventId, entry.nearby])).toEqual([
        [fiEvent.id, false],
        [otherEvent.id, true],
      ]);
    });

    it('ignores the device parameter for a viewer with carreras', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      const fiEvent = await seedEvent(fiUnju, {
        dates: [{ startsAt: inDays(1) }],
      });
      const ownEvent = await seedEvent(faculty, {
        dates: [{ startsAt: inDays(4) }],
      });
      await saveAll(viewer, [fiEvent, ownEvent]);

      const { items } = await list(
        { saved: 'true', faculty: fiUnju.id },
        viewer,
      );

      expect(items.map((entry) => [entry.eventId, entry.nearby])).toEqual([
        [ownEvent.id, false],
        [fiEvent.id, true],
      ]);
    });

    it('refuses an unknown facultad and unknown parameters', async () => {
      expect((await get({ faculty: randomUUID() })).status).toBe(400);
      expect((await get({ faculty: 'FI' })).status).toBe(400);
      expect((await get({ order: 'title' })).status).toBe(400);
    });
  });

  describe('filters', () => {
    it('Tipo: one or more tipos, and nothing else', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      const talk = await seedEvent(faculty, {
        category: 'TALK',
        dates: [{ startsAt: inDays(1) }],
      });
      const workshop = await seedEvent(faculty, {
        category: 'WORKSHOP',
        dates: [{ startsAt: inDays(2) }],
      });
      await seedEvent(faculty, {
        category: 'SPORTS_CULTURE',
        dates: [{ startsAt: inDays(3) }],
      });

      const one = await list({ category: 'TALK' }, viewer);
      const two = await list({ category: ['TALK', 'WORKSHOP'] }, viewer);

      expect(entryIds(ownSection(one.items))).toEqual(dateIds(talk));
      expect(one.items.every((entry) => entry.category === 'TALK')).toBe(true);
      expect(entryIds(ownSection(two.items))).toEqual(dateIds(talk, workshop));
      expect((await get({ category: 'PARTY' })).status).toBe(400);
    });

    it('Gratis: only free eventos', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      const free = await seedEvent(faculty, {
        isFree: true,
        dates: [{ startsAt: inDays(2) }],
      });
      await seedEvent(faculty, { dates: [{ startsAt: inDays(1) }] });

      const { items } = await list({ free: 'true' }, viewer);

      expect(entryIds(ownSection(items))).toEqual(dateIds(free));
      expect(items.every((entry) => entry.isFree)).toBe(true);
      expect((await get({ free: 'yes' })).status).toBe(400);
    });

    it.each([
      ['a Wednesday', WEDNESDAY_NOON],
      ['a Sunday night', SUNDAY_LATE],
    ])(
      '«Weekend filter» and Esta semana, by the Jujuy calendar, on %s',
      (_day, now) =>
        at(now, async () => {
          const week = thisWeekRange(now);
          const weekend = weekendRange(now);
          const faculty = await newFaculty();
          const viewer = await studentOf(faculty);
          const onWeekend = await seedEvent(faculty, {
            dates: [{ startsAt: shift(weekend.to, -MINUTE_MS) }],
          });
          // Only Monday to Friday have days of the week before the weekend.
          const onWeekday =
            weekend.from.getTime() > now.getTime()
              ? await seedEvent(faculty, {
                  dates: [{ startsAt: shift(weekend.from, -MINUTE_MS) }],
                })
              : null;
          await seedEvent(faculty, {
            dates: [{ startsAt: shift(weekend.to, 2 * HOUR_MS) }],
          });
          // Still running, but it started before today.
          await seedEvent(faculty, {
            dates: [
              { startsAt: shift(week.from, -HOUR_MS), endsAt: inDays(1) },
            ],
          });

          const weekendPage = await list({ when: 'weekend' }, viewer);
          const weekPage = await list({ when: 'week' }, viewer);

          expect(entryIds(ownSection(weekendPage.items))).toEqual(
            dateIds(onWeekend),
          );
          expect(entryIds(ownSection(weekPage.items))).toEqual(
            onWeekday ? dateIds(onWeekday, onWeekend) : dateIds(onWeekend),
          );
          for (const entry of weekendPage.items) {
            const start = new Date(entry.startsAt).getTime();
            expect(start).toBeGreaterThanOrEqual(weekend.from.getTime());
            expect(start).toBeLessThan(weekend.to.getTime());
          }
          expect((await get({ when: 'month' })).status).toBe(400);
        }),
    );

    it('Horario: mañana, tarde and noche by the start time in Jujuy', async () => {
      // Tuesday next week at 00:00 in Jujuy; Argentina keeps UTC-3 all year.
      const day = shift(thisWeekRange(new Date()).to, DAY_MS);
      const at = (hours: number, minutes = 0) =>
        shift(day, hours * HOUR_MS + minutes * MINUTE_MS);
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      const seedAt = (startsAt: Date) =>
        seedEvent(faculty, { dates: [{ startsAt }] });
      const nine = await seedAt(at(9));
      const lateMorning = await seedAt(at(12, 59));
      const one = await seedAt(at(13));
      const lateAfternoon = await seedAt(at(18, 59));
      const seven = await seedAt(at(19));
      // 01:00 UTC of the next day, still noche in Jujuy.
      const ten = await seedAt(at(22));
      expect(horarioOf(at(12, 59))).toBe('MORNING');
      expect(horarioOf(at(22))).toBe('NIGHT');

      const own = async (time: string) =>
        entryIds(ownSection((await list({ time }, viewer)).items));

      expect(await own('morning')).toEqual(dateIds(nine, lateMorning));
      expect(await own('afternoon')).toEqual(dateIds(one, lateAfternoon));
      expect(await own('night')).toEqual(dateIds(seven, ten));
      expect((await get({ time: 'MORNING' })).status).toBe(400);
    });

    it('«Mi facultad and audiencia»: own «Mi facultad» eventos plus every UNJu-wide or open one', async () => {
      const mine = await newFaculty('FI');
      const other = await newFaculty('FCE');
      const viewer = await studentOf(mine);
      const ownFaculty = await seedEvent(mine, {
        audience: 'FACULTY',
        dates: [{ startsAt: inDays(1) }],
      });
      const ownUniversity = await seedEvent(mine, {
        audience: 'UNIVERSITY',
        dates: [{ startsAt: inDays(2) }],
      });
      const otherFaculty = await seedEvent(other, {
        audience: 'FACULTY',
        dates: [{ startsAt: inDays(1) }],
      });
      const otherUniversity = await seedEvent(other, {
        audience: 'UNIVERSITY',
        dates: [{ startsAt: inDays(2) }],
      });
      const otherOpen = await seedEvent(other, {
        audience: 'OPEN',
        dates: [{ startsAt: inDays(3) }],
      });
      await saveAll(viewer, [
        ownFaculty,
        ownUniversity,
        otherFaculty,
        otherUniversity,
        otherOpen,
      ]);

      const filtered = await list({ mine: 'true' }, viewer);
      const savedAndMine = await list({ mine: 'true', saved: 'true' }, viewer);

      expect(entryIds(ownSection(filtered.items))).toEqual(
        dateIds(ownFaculty, ownUniversity),
      );
      expect(entryIds(savedAndMine.items)).toEqual(
        dateIds(ownFaculty, ownUniversity, otherUniversity, otherOpen),
      );
      expect(entryIds(filtered.items)).not.toContain(otherFaculty.dates[0].id);
    });

    it('Mi facultad needs a facultad, from the carreras or the device', async () => {
      expect((await get({ mine: 'true' })).status).toBe(400);
      expect(
        (await get({ mine: 'true' }, await createUser(prisma))).status,
      ).toBe(400);
      expect((await get({ mine: 'true', faculty: fiUnju.id })).status).toBe(
        200,
      );
    });

    it('Guardados: only the eventos the viewer saved that are still public', async () => {
      const faculty = await newFaculty();
      const viewer = await createUser(prisma);
      const someone = await createUser(prisma);
      const first = await seedEvent(faculty, {
        dates: [{ startsAt: inDays(3) }, { startsAt: inDays(9) }],
      });
      const second = await seedEvent(faculty, {
        dates: [{ startsAt: inDays(5) }],
      });
      const pending = await seedEvent(faculty, { status: 'PENDING_REVIEW' });
      const notSaved = await seedEvent(faculty);
      await saveAll(viewer, [first, second, pending]);
      await saveAll(someone, [notSaved]);

      const { items, nextCursor } = await list({ saved: 'true' }, viewer);

      expect(entryIds(items)).toEqual([
        first.dates[0].id,
        second.dates[0].id,
        first.dates[1].id,
      ]);
      expect(nextCursor).toBeNull();
    });

    it('«Me interesan»: only the eventos the viewer marked', async () => {
      const faculty = await newFaculty();
      const viewer = await createUser(prisma);
      const marked = await seedEvent(faculty, { interestCount: 1 });
      const saved = await seedEvent(faculty);
      await prisma.eventInterest.create({
        data: { eventId: marked.id, userId: viewer.id },
      });
      await saveAll(viewer, [saved]);

      const { items } = await list({ interested: 'true' }, viewer);

      expect(
        items.map((entry) => [entry.eventId, entry.interestCount]),
      ).toEqual([[marked.id, 1]]);
    });

    it('«Guardados while signed out»: Guardados and «Me interesan» need a session', async () => {
      expect((await get({ saved: 'true' })).status).toBe(401);
      expect((await get({ interested: 'true' })).status).toBe(401);
    });

    it('combines Tipo with Gratis', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      const freeTalk = await seedEvent(faculty, {
        category: 'TALK',
        isFree: true,
        dates: [{ startsAt: inDays(3) }],
      });
      await seedEvent(faculty, {
        category: 'TALK',
        dates: [{ startsAt: inDays(1) }],
      });
      await seedEvent(faculty, {
        category: 'WORKSHOP',
        isFree: true,
        dates: [{ startsAt: inDays(2) }],
      });

      const { items } = await list({ category: 'TALK', free: 'true' }, viewer);

      expect(entryIds(ownSection(items))).toEqual(dateIds(freeTalk));
    });

    it('combines Esta semana with Horario', () =>
      at(WEDNESDAY_NOON, async () => {
        const week = thisWeekRange(new Date());
        const faculty = await newFaculty();
        const viewer = await studentOf(faculty);
        // Today at 12:00 and 14:00 in Jujuy, running until next week.
        const until = shift(week.to, 12 * HOUR_MS);
        const weekMorning = await seedEvent(faculty, {
          dates: [{ startsAt: shift(week.from, 12 * HOUR_MS), endsAt: until }],
        });
        await seedEvent(faculty, {
          dates: [{ startsAt: shift(week.from, 14 * HOUR_MS), endsAt: until }],
        });
        await seedEvent(faculty, {
          dates: [{ startsAt: shift(week.to, 10 * HOUR_MS) }],
        });

        const { items } = await list({ when: 'week', time: 'morning' }, viewer);

        expect(entryIds(ownSection(items))).toEqual(dateIds(weekMorning));
      }));
  });

  describe('reads only', () => {
    it('reading writes nothing, and saving never changes the Me interesa count', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      const event = await seedEvent(faculty, { interestCount: 2 });

      await list({}, viewer);
      await saveAll(viewer, [event]);
      const { items } = await list({ saved: 'true' }, viewer);

      expect(items.map((entry) => entry.interestCount)).toEqual([2]);
      expect(
        await prisma.event.findUniqueOrThrow({
          where: { id: event.id },
          select: { interestCount: true, updatedAt: true },
        }),
      ).toEqual({ interestCount: 2, updatedAt: event.updatedAt });
    });
  });

  describe('keyset pagination', () => {
    /**
     * The whole listing as the database holds it now, in the listing order.
     * Fechas whose upcoming window closes around now are left out of both
     * sides, as they may expire between the walk and this read.
     */
    async function fullListing(viewerFaculties: string[]) {
      const now = new Date();
      const rows = await prisma.eventDate.findMany({
        where: {
          event: {
            deletedAt: null,
            OR: [
              { status: 'PUBLISHED' },
              {
                status: 'HIDDEN',
                hiddenAt: {
                  lt: new Date(
                    now.getTime() - HIDDEN_REVIEW_WINDOW_DAYS * DAY_MS,
                  ),
                },
              },
            ],
          },
        },
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          event: { select: { facultyId: true } },
        },
      });
      const closingSoon = new Set(
        rows
          .filter((row) => {
            const end =
              row.endsAt?.getTime() ?? row.startsAt.getTime() + 3 * HOUR_MS;
            return Math.abs(end - now.getTime()) < 5 * MINUTE_MS;
          })
          .map((row) => row.id),
      );
      const own = (row: (typeof rows)[number]) =>
        viewerFaculties.includes(row.event.facultyId) ? 0 : 1;
      const expected = rows
        .filter((row) => !closingSoon.has(row.id) && isUpcomingFecha(row, now))
        .sort(
          (a, b) =>
            own(a) - own(b) ||
            a.startsAt.getTime() - b.startsAt.getTime() ||
            (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
        )
        .map((row) => row.id);
      return { expected, closingSoon };
    }

    /** 45 fechas, many sharing a start time, so pages break inside ties. */
    async function seedMany(faculty: Faculty) {
      const base = inDays(20);
      const events: Seeded[] = [];
      for (let i = 0; i < 15; i += 1) {
        events.push(
          await seedEvent(faculty, {
            dates: [0, 1, 2].map((k) => ({
              startsAt: shift(base, ((i + 5 * k) % 20) * HOUR_MS),
            })),
          }),
        );
      }
      return events
        .flatMap((event) => event.dates)
        .sort(
          (a, b) =>
            a.startsAt.getTime() - b.startsAt.getTime() ||
            (a.id < b.id ? -1 : 1),
        )
        .map((date) => date.id);
    }

    it('walks every page with no gaps or repeats, for a viewer with a facultad', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      const seeded = await seedMany(faculty);

      const walked = await walk({}, viewer);
      const { expected, closingSoon } = await fullListing([faculty.id]);

      const ids = entryIds(walked);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.slice(0, seeded.length)).toEqual(seeded);
      expect(walked.slice(0, seeded.length).every((e) => !e.nearby)).toBe(true);
      expect(walked.slice(seeded.length).every((e) => e.nearby)).toBe(true);
      expect(ids.filter((id) => !closingSoon.has(id))).toEqual(expected);
    }, 300_000);

    it('walks every page with no gaps or repeats, for a viewer without a facultad', async () => {
      const faculty = await newFaculty();
      const seeded = await seedMany(faculty);

      const walked = await walk();
      const { expected, closingSoon } = await fullListing([]);

      const ids = entryIds(walked);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.filter((id) => seeded.includes(id))).toEqual(seeded);
      expect(ids.filter((id) => !closingSoon.has(id))).toEqual(expected);
    }, 300_000);

    it('refuses a malformed cursor, and a cursor of another viewer order', async () => {
      const faculty = await newFaculty();
      const viewer = await studentOf(faculty);
      await seedMany(faculty);

      const { nextCursor } = await list({}, viewer);
      expect(nextCursor).toEqual(expect.any(String));

      expect((await get({ cursor: 'not-a-cursor' })).status).toBe(400);
      expect(
        (await get({ cursor: Buffer.from('{"x":1}').toString('base64url') }))
          .status,
      ).toBe(400);
      expect((await get({ cursor: nextCursor! })).status).toBe(400);
      expect((await get({ cursor: nextCursor! }, viewer)).status).toBe(200);
    });
  });
});
