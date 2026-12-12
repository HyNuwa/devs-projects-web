import { randomUUID } from 'node:crypto';

import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { EventListingService } from '../src/modules/events/event-listing.service';
import { thisWeekRange, weekendRange } from '../src/modules/events/event-rules';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import { HIDDEN_REVIEW_WINDOW_DAYS } from '../src/modules/moderation/visibility';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  eventFixtures,
  type EventEntry,
  type Faculty,
  type SeededEvent,
} from './fixtures/events';
import { bearer, createE2eApp, type E2eUser } from './support/e2e-app';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR_MS);
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const shift = (instant: Date, ms: number) => new Date(instant.getTime() + ms);
const iso = (date: Date) => date.toISOString();

type Params = Record<string, string | string[]>;

/**
 * Runs `probe` with the process clock, the server's included, fixed at `now`, so
 * a run that crosses Sunday 24:00 in Jujuy cannot move the week under it.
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
/** The first Wednesday of March of `year`, at 12:00 in Jujuy (UTC-3). */
function wednesdayNoon(year: number) {
  const march1 = new Date(Date.UTC(year, 2, 1, 15));
  return shift(march1, ((3 - march1.getUTCDay() + 7) % 7) * DAY_MS);
}

const dateIds = (...events: SeededEvent[]) =>
  events.flatMap((event) => event.dates.map((date) => date.id));

/**
 * `GET /events/featured` (openspec events/discovery «Destacado») and
 * `GET /events/month` («Month calendar» with the «Listing filters»).
 */
describe('GET /events/featured and /events/month (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let fx: Awaited<ReturnType<typeof eventFixtures>>;
  let fiUnju: Faculty;

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    fx = await eventFixtures(prisma);
    fiUnju = await prisma.faculty.findUniqueOrThrow({
      where: { id: FI_UNJU_FACULTY_ID },
      select: { id: true, name: true, shortName: true },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  function get(path: string, params: Params = {}, viewer?: E2eUser) {
    const query = new URLSearchParams(
      Object.entries(params).flatMap(([key, value]) =>
        (Array.isArray(value) ? value : [value]).map((v) => [key, v]),
      ),
    ).toString();
    const call = request(app.getHttpServer()).get(
      `/api/v1/events/${path}${query ? `?${query}` : ''}`,
    );
    return viewer ? call.set('Authorization', bearer(app, viewer)) : call;
  }

  /**
   * The Destacado takes no filters, so it ranks every evento in the database,
   * including the rows earlier runs and other files left. Each probe therefore
   * starts above the highest Me interesa count of any evento with a fecha from
   * yesterday on, whatever its status: a superset of every evento that can
   * compete now or later in this run.
   */
  async function topInterest() {
    const { _max } = await prisma.event.aggregate({
      _max: { interestCount: true },
      where: { dates: { some: { startsAt: { gte: hoursAgo(24) } } } },
    });
    return _max.interestCount ?? 0;
  }

  async function featured(params: Params = {}, viewer?: E2eUser) {
    const response = await get('featured', params, viewer);
    expect(response.status).toBe(200);
    return (response.body as { featured: EventEntry | null }).featured;
  }

  describe('Destacado', () => {
    it('«Most marked evento»: the one with 30 Me interesa beats the one with 12', async () => {
      const faculty = await fx.newFaculty();
      const base = await topInterest();
      await fx.seedEvent(faculty, {
        interestCount: base + 12,
        dates: [{ startsAt: inDays(1) }],
      });
      const startsAt = inDays(4);
      const endsAt = shift(startsAt, 2 * HOUR_MS);
      const thirty = await fx.seedEvent(faculty, {
        interestCount: base + 30,
        category: 'WORKSHOP',
        modality: 'HYBRID',
        place: 'Aula Magna',
        isFree: true,
        images: ['/uploads/events/x/0-cover.webp'],
        dates: [{ startsAt, endsAt }],
      });

      expect(await featured()).toEqual({
        eventId: thirty.id,
        dateId: thirty.dates[0].id,
        startsAt: iso(startsAt),
        endsAt: iso(endsAt),
        title: thirty.title,
        category: 'WORKSHOP',
        faculty,
        cover: '/uploads/events/x/0-cover.webp',
        modality: 'HYBRID',
        place: 'Aula Magna',
        interestCount: base + 30,
        isFree: true,
        nearby: false,
      });
    });

    it('a tie goes to the evento with the earliest fecha, then to the lower evento id', async () => {
      const faculty = await fx.newFaculty();
      const count = (await topInterest()) + 100;
      await fx.seedEvent(faculty, {
        interestCount: count,
        dates: [{ startsAt: inDays(3) }],
      });
      const earliest = await fx.seedEvent(faculty, {
        interestCount: count,
        dates: [{ startsAt: inDays(6) }, { startsAt: inDays(1) }],
      });

      const first = await featured();
      expect([first?.eventId, first?.dateId]).toEqual([
        earliest.id,
        earliest.dates[0].id,
      ]);

      const sameCount = count + 100;
      const startsAt = inDays(2);
      const a = await fx.seedEvent(faculty, {
        interestCount: sameCount,
        dates: [{ startsAt }],
      });
      const b = await fx.seedEvent(faculty, {
        interestCount: sameCount,
        dates: [{ startsAt }],
      });
      const lower = a.id < b.id ? a : b;

      expect((await featured())?.eventId).toBe(lower.id);
    });

    it('only fechas starting in the next 7 days count: not one 8 days away, nor one that started an hour ago', async () => {
      const faculty = await fx.newFaculty();
      const base = await topInterest();
      await fx.seedEvent(faculty, {
        interestCount: base + 1000,
        dates: [{ startsAt: inDays(8) }],
      });
      await fx.seedEvent(faculty, {
        interestCount: base + 1000,
        dates: [{ startsAt: hoursAgo(1), endsAt: inHours(2) }],
      });
      const inWindow = await fx.seedEvent(faculty, {
        interestCount: base + 1,
        dates: [{ startsAt: inDays(6) }],
      });

      expect((await featured())?.eventId).toBe(inWindow.id);
    });

    it('a non-public or deleted evento is never chosen', async () => {
      const faculty = await fx.newFaculty();
      const base = await topInterest();
      const decoy = {
        interestCount: base + 1000,
        dates: [{ startsAt: inDays(1) }],
      };
      for (const status of ['PENDING_REVIEW', 'REJECTED', 'REMOVED'] as const) {
        await fx.seedEvent(faculty, { ...decoy, status });
      }
      await fx.seedEvent(faculty, {
        ...decoy,
        status: 'HIDDEN',
        hiddenAt: hoursAgo(1),
      });
      await fx.seedEvent(faculty, { ...decoy, deletedAt: hoursAgo(1) });
      const published = await fx.seedEvent(faculty, {
        interestCount: base + 1,
        dates: [{ startsAt: inDays(2) }],
      });

      expect((await featured())?.eventId).toBe(published.id);

      // Hidden content nobody reviewed in 7 days is public again (shared rule).
      const overdueHidden = await fx.seedEvent(faculty, {
        interestCount: base + 2,
        status: 'HIDDEN',
        hiddenAt: new Date(
          Date.now() - (HIDDEN_REVIEW_WINDOW_DAYS + 1) * DAY_MS,
        ),
        dates: [{ startsAt: inDays(3) }],
      });

      expect((await featured())?.eventId).toBe(overdueHidden.id);
    });

    it('the entry is the evento’s earliest fecha in the window', async () => {
      const faculty = await fx.newFaculty();
      const ciclo = await fx.seedEvent(faculty, {
        interestCount: (await topInterest()) + 100,
        dates: [
          { startsAt: hoursAgo(1), endsAt: inHours(1) },
          { startsAt: inDays(5) },
          { startsAt: inDays(2) },
          { startsAt: inDays(9) },
        ],
      });
      const inTwoDays = ciclo.dates.find(
        (date) => date.startsAt.getTime() > Date.now(),
      )!;

      const entry = await featured();

      expect([entry?.eventId, entry?.dateId, entry?.startsAt]).toEqual([
        ciclo.id,
        inTwoDays.id,
        iso(inTwoDays.startsAt),
      ]);
    });

    it('marks «Facultad cercana» from the viewer’s carreras or the device facultad', async () => {
      const faculty = await fx.newFaculty();
      const event = await fx.seedEvent(faculty, {
        interestCount: (await topInterest()) + 100,
        dates: [{ startsAt: inDays(1) }],
      });
      const student = await fx.studentOf(faculty);
      const elsewhere = await fx.studentOf(await fx.newFaculty());

      const nearby = async (params: Params, viewer?: E2eUser) => {
        const entry = await featured(params, viewer);
        expect(entry?.eventId).toBe(event.id);
        return entry?.nearby;
      };

      expect(await nearby({})).toBe(false);
      expect(await nearby({}, student)).toBe(false);
      expect(await nearby({}, elsewhere)).toBe(true);
      expect(await nearby({ faculty: fiUnju.id })).toBe(true);
    });

    it('takes no filters, and refuses an unknown facultad', async () => {
      expect((await get('featured', { category: 'TALK' })).status).toBe(400);
      expect((await get('featured', { cursor: 'x' })).status).toBe(400);
      expect((await get('featured', { faculty: randomUUID() })).status).toBe(
        400,
      );
    });

    /**
     * Other files keep public eventos with fechas in the next 7 days, so an
     * empty window cannot be reached through HTTP. The service is asked at a
     * fixed instant in the past instead, a week where this test only writes
     * fechas outside the window or eventos that are not public.
     */
    it('is null when no public evento has a fecha in the next 7 days', async () => {
      const now = new Date('2004-03-10T15:00:00.000Z');
      const faculty = await fx.newFaculty();
      const decoy = { interestCount: 50 };
      await fx.seedEvent(faculty, {
        ...decoy,
        dates: [{ startsAt: shift(now, 8 * DAY_MS) }],
      });
      await fx.seedEvent(faculty, {
        ...decoy,
        dates: [
          { startsAt: shift(now, -HOUR_MS), endsAt: shift(now, HOUR_MS) },
        ],
      });
      await fx.seedEvent(faculty, {
        ...decoy,
        status: 'PENDING_REVIEW',
        dates: [{ startsAt: shift(now, DAY_MS) }],
      });
      await fx.seedEvent(faculty, {
        ...decoy,
        deletedAt: now,
        dates: [{ startsAt: shift(now, DAY_MS) }],
      });
      const listing = app.get(EventListingService);

      expect(await listing.featured(null, {}, now)).toEqual({ featured: null });
      expect(
        await listing.featured(null, {}, shift(now, 7 * DAY_MS + MINUTE_MS)),
      ).toEqual({ featured: expect.objectContaining({ interestCount: 50 }) });
    });
  });

  describe('month calendar', () => {
    /**
     * A future year of this run, so each month holds few rows of other runs.
     * Every probe still reads only the entries of facultades of its own.
     */
    const YEAR = 2100 + Math.floor(Math.random() * 800);
    const pad = (n: number) => String(n).padStart(2, '0');
    const monthOf = (year: number, month: number) => `${year}-${pad(month)}`;
    /** That wall-clock time in Jujuy; Argentina keeps UTC-3 all year. */
    const jujuy = (
      year: number,
      month: number,
      day: number,
      hour = 12,
      min = 0,
    ) => new Date(Date.UTC(year, month - 1, day, hour + 3, min));
    /** The Jujuy calendar day of an instant, `YYYY-MM-DD`. */
    const jujuyDay = (instant: Date) =>
      new Date(instant.getTime() - 3 * HOUR_MS).toISOString().slice(0, 10);

    type Calendar = {
      month: string;
      days: { date: string; entries: EventEntry[] }[];
      truncated: boolean;
    };

    /** The calendar, checked for its shape: days in order, each with its own fechas in order. */
    async function calendar(params: Params = {}, viewer?: E2eUser) {
      const response = await get('month', params, viewer);
      expect(response.status).toBe(200);
      const body = response.body as Calendar;
      expect(Object.keys(body).sort()).toEqual(['days', 'month', 'truncated']);
      const dates = body.days.map((day) => day.date);
      expect(dates).toEqual([...new Set(dates)].sort());
      for (const day of body.days) {
        expect(day.date.startsWith(`${body.month}-`)).toBe(true);
        expect(day.entries.length).toBeGreaterThan(0);
        for (const entry of day.entries) {
          expect(jujuyDay(new Date(entry.startsAt))).toBe(day.date);
        }
        const keys = day.entries.map((e) => `${e.startsAt} ${e.dateId}`);
        expect(keys).toEqual([...keys].sort());
      }
      return body;
    }

    /** The days and fecha ids of the entries of `faculties` only. */
    function probe({ days }: Calendar, ...faculties: Faculty[]) {
      const ids = new Set(faculties.map((faculty) => faculty.id));
      return days
        .map(({ date, entries }) => ({
          date,
          ids: entries
            .filter((entry) => ids.has(entry.faculty.id))
            .map((entry) => entry.dateId),
        }))
        .filter((day) => day.ids.length > 0);
    }

    const byStart = (...dates: { id: string; startsAt: Date }[]) =>
      [...dates]
        .sort(
          (a, b) =>
            a.startsAt.getTime() - b.startsAt.getTime() ||
            (a.id < b.id ? -1 : 1),
        )
        .map((date) => date.id);

    it('«Busy day»: every fecha of the day, by start and then fecha id, and a ciclo on each of its days', async () => {
      const faculty = await fx.newFaculty();
      const seedAt = (startsAt: Date) =>
        fx.seedEvent(faculty, { dates: [{ startsAt }] });
      const night = await seedAt(jujuy(YEAR, 3, 10, 21));
      const morningA = await seedAt(jujuy(YEAR, 3, 10, 10));
      const startsAt = jujuy(YEAR, 3, 10, 18);
      const endsAt = jujuy(YEAR, 3, 10, 20);
      const evening = await fx.seedEvent(faculty, {
        category: 'WORKSHOP',
        modality: 'VIRTUAL',
        place: 'Aula 9',
        isFree: true,
        interestCount: 3,
        images: ['/uploads/events/y/0-cover.webp'],
        dates: [{ startsAt, endsAt }],
      });
      const morningB = await seedAt(jujuy(YEAR, 3, 10, 10));
      const ciclo = await fx.seedEvent(faculty, {
        dates: [
          { startsAt: jujuy(YEAR, 3, 24, 19) },
          { startsAt: jujuy(YEAR, 3, 3, 19) },
        ],
      });

      const body = await calendar({ month: monthOf(YEAR, 3) });

      expect(body.month).toBe(monthOf(YEAR, 3));
      expect(probe(body, faculty)).toEqual([
        { date: `${monthOf(YEAR, 3)}-03`, ids: [ciclo.dates[0].id] },
        {
          date: `${monthOf(YEAR, 3)}-10`,
          ids: [
            ...byStart(morningA.dates[0], morningB.dates[0]),
            evening.dates[0].id,
            night.dates[0].id,
          ],
        },
        { date: `${monthOf(YEAR, 3)}-24`, ids: [ciclo.dates[1].id] },
      ]);
      const day = body.days.find((d) => d.date === `${monthOf(YEAR, 3)}-10`);
      expect(
        day?.entries.find((entry) => entry.eventId === evening.id),
      ).toEqual({
        eventId: evening.id,
        dateId: evening.dates[0].id,
        startsAt: iso(startsAt),
        endsAt: iso(endsAt),
        title: evening.title,
        category: 'WORKSHOP',
        faculty,
        cover: '/uploads/events/y/0-cover.webp',
        modality: 'VIRTUAL',
        place: null,
        interestCount: 3,
        isFree: true,
        nearby: false,
      });
    });

    it('«Month over the cap»: 1000 fechas fit; with 1001 the latest by start is left out and `truncated` says so', async () => {
      // A year of its own, so the cap counts only this probe's fechas.
      const year = 3000 + Math.floor(Math.random() * 900);
      const month = monthOf(year, 3);
      const faculty = await fx.newFaculty();
      const first = jujuy(year, 3, 1, 0);
      const event = await fx.seedEvent(faculty, {
        dates: [{ startsAt: first }],
      });
      try {
        // One every 40 minutes: the 1000th starts on 28 March.
        await prisma.eventDate.createMany({
          data: Array.from({ length: 999 }, (_, i) => ({
            eventId: event.id,
            startsAt: shift(first, (i + 1) * 40 * MINUTE_MS),
          })),
        });
        const fechas = await prisma.eventDate.findMany({
          where: { eventId: event.id },
          select: { id: true, startsAt: true },
        });
        const ids = (body: Calendar) =>
          probe(body, faculty).flatMap((day) => day.ids);

        const full = await calendar({ month });
        expect(full.truncated).toBe(false);
        expect(ids(full)).toEqual(byStart(...fechas));

        await prisma.eventDate.create({
          data: { eventId: event.id, startsAt: jujuy(year, 3, 31, 23, 59) },
        });
        const over = await calendar({ month });
        expect(over.truncated).toBe(true);
        expect(ids(over)).toEqual(byStart(...fechas));
      } finally {
        await prisma.event.delete({ where: { id: event.id } });
      }
    });

    it('«Earlier month»: the fechas of a month that already passed are returned', async () => {
      const [year, month] = jujuyDay(new Date()).split('-').map(Number);
      const previous = month === 1 ? [year - 1, 12] : [year, month - 1];
      const faculty = await fx.newFaculty();
      const viewer = await fx.studentOf(faculty);
      const first = await fx.seedEvent(faculty, {
        dates: [{ startsAt: jujuy(previous[0], previous[1], 1, 10) }],
      });
      const middle = await fx.seedEvent(faculty, {
        dates: [
          {
            startsAt: jujuy(previous[0], previous[1], 15, 10),
            endsAt: jujuy(previous[0], previous[1], 15, 12),
          },
        ],
      });
      // Guardados keeps the probe inside the 1000-fecha cap of a month that
      // every run of the suite fills.
      await fx.saveAll(viewer.id, [first, middle]);

      const body = await calendar(
        { month: monthOf(previous[0], previous[1]), saved: 'true' },
        viewer,
      );

      expect(probe(body, faculty)).toEqual([
        {
          date: `${monthOf(previous[0], previous[1])}-01`,
          ids: dateIds(first),
        },
        {
          date: `${monthOf(previous[0], previous[1])}-15`,
          ids: dateIds(middle),
        },
      ]);
    });

    it('a fecha belongs to the Jujuy day it starts on, not the UTC one', async () => {
      const faculty = await fx.newFaculty();
      const seedAt = (startsAt: Date) =>
        fx.seedEvent(faculty, { dates: [{ startsAt }] });
      // 21:30 in Jujuy on 31 May is 00:30 UTC on 1 June.
      const mayLast = await seedAt(jujuy(YEAR, 5, 31, 21, 30));
      const juneFirst = await seedAt(jujuy(YEAR, 6, 1, 0, 30));
      // 23:30 in Jujuy on 30 June is 02:30 UTC on 1 July.
      const juneLast = await seedAt(jujuy(YEAR, 6, 30, 23, 30));
      const julyFirst = await seedAt(jujuy(YEAR, 7, 1, 0, 30));
      // The last night of the year is already the next year in UTC.
      const newYearsEve = await seedAt(jujuy(YEAR, 12, 31, 23, 30));
      await seedAt(jujuy(YEAR + 1, 1, 1, 0, 30));

      const days = async (year: number, month: number) =>
        probe(await calendar({ month: monthOf(year, month) }), faculty);

      expect(await days(YEAR, 6)).toEqual([
        { date: `${YEAR}-06-01`, ids: dateIds(juneFirst) },
        { date: `${YEAR}-06-30`, ids: dateIds(juneLast) },
      ]);
      expect(await days(YEAR, 5)).toEqual([
        { date: `${YEAR}-05-31`, ids: dateIds(mayLast) },
      ]);
      expect(await days(YEAR, 7)).toEqual([
        { date: `${YEAR}-07-01`, ids: dateIds(julyFirst) },
      ]);
      expect((await days(YEAR, 12)).map((day) => day.ids)).toEqual([
        dateIds(newYearsEve),
      ]);
    });

    it('defaults to the current Jujuy month, and refuses a malformed or impossible month', async () => {
      const faculty = await fx.newFaculty();
      const viewer = await fx.studentOf(faculty);
      const now = new Date();
      const today = await fx.seedEvent(faculty, { dates: [{ startsAt: now }] });
      // Guardados keeps the probe inside the 1000-fecha cap of a month that
      // every run of the suite fills.
      await fx.saveAll(viewer.id, [today]);

      const body = await calendar({ saved: 'true' }, viewer);

      expect(body.month).toBe(jujuyDay(now).slice(0, 7));
      expect(probe(body, faculty)).toEqual([
        { date: jujuyDay(now), ids: dateIds(today) },
      ]);
      for (const month of [
        '2026-13',
        '2026-00',
        '2026-1',
        '26-01',
        'abc',
        '2026-01-01',
        '',
      ]) {
        expect((await get('month', { month })).status, month).toBe(400);
      }
    });

    it('«Evento in revisión previa»: only public, undeleted eventos', async () => {
      const faculty = await fx.newFaculty();
      const on = (day: number) => [{ startsAt: jujuy(YEAR, 9, day) }];
      const published = await fx.seedEvent(faculty, { dates: on(1) });
      for (const status of ['PENDING_REVIEW', 'REJECTED', 'REMOVED'] as const) {
        await fx.seedEvent(faculty, { status, dates: on(2) });
      }
      await fx.seedEvent(faculty, {
        status: 'HIDDEN',
        hiddenAt: hoursAgo(1),
        dates: on(3),
      });
      await fx.seedEvent(faculty, { deletedAt: hoursAgo(1), dates: on(4) });
      const overdueHidden = await fx.seedEvent(faculty, {
        status: 'HIDDEN',
        hiddenAt: new Date(
          Date.now() - (HIDDEN_REVIEW_WINDOW_DAYS + 1) * DAY_MS,
        ),
        dates: on(5),
      });

      const body = await calendar({ month: monthOf(YEAR, 9) });

      expect(probe(body, faculty).map((day) => day.ids)).toEqual([
        dateIds(published),
        dateIds(overdueHidden),
      ]);
    });

    it('marks «Facultad cercana» but keeps the start order, with no facultad first', async () => {
      const mine = await fx.newFaculty();
      const other = await fx.newFaculty();
      const student = await fx.studentOf(mine);
      const otherEvent = await fx.seedEvent(other, {
        dates: [{ startsAt: jujuy(YEAR, 8, 2, 10) }],
      });
      const ownEvent = await fx.seedEvent(mine, {
        dates: [{ startsAt: jujuy(YEAR, 8, 2, 12) }],
      });
      const month = monthOf(YEAR, 8);

      const nearbyOf = async (params: Params, viewer?: E2eUser) =>
        (await calendar({ month, ...params }, viewer)).days
          .flatMap((day) => day.entries)
          .filter((e) => [otherEvent.id, ownEvent.id].includes(e.eventId))
          .map((e) => [e.eventId, e.nearby]);

      expect(await nearbyOf({}, student)).toEqual([
        [otherEvent.id, true],
        [ownEvent.id, false],
      ]);
      expect(await nearbyOf({})).toEqual([
        [otherEvent.id, false],
        [ownEvent.id, false],
      ]);
      expect(await nearbyOf({ faculty: fiUnju.id })).toEqual([
        [otherEvent.id, true],
        [ownEvent.id, true],
      ]);
    });

    describe('filters', () => {
      const month = monthOf(YEAR, 4);
      const on = (day: number, hour = 12) => [
        { startsAt: jujuy(YEAR, 4, day, hour) },
      ];
      const ids = async (
        faculties: Faculty[],
        params: Params,
        viewer?: E2eUser,
      ) =>
        probe(
          await calendar({ month, ...params }, viewer),
          ...faculties,
        ).flatMap((day) => day.ids);

      it('Tipo, Gratis and their combination', async () => {
        const faculty = await fx.newFaculty();
        const talk = await fx.seedEvent(faculty, {
          category: 'TALK',
          dates: on(1),
        });
        const freeTalk = await fx.seedEvent(faculty, {
          category: 'TALK',
          isFree: true,
          dates: on(2),
        });
        const freeWorkshop = await fx.seedEvent(faculty, {
          category: 'WORKSHOP',
          isFree: true,
          dates: on(3),
        });
        await fx.seedEvent(faculty, {
          category: 'SPORTS_CULTURE',
          dates: on(4),
        });

        expect(await ids([faculty], { category: 'TALK' })).toEqual(
          dateIds(talk, freeTalk),
        );
        expect(
          await ids([faculty], { category: ['TALK', 'WORKSHOP'] }),
        ).toEqual(dateIds(talk, freeTalk, freeWorkshop));
        expect(await ids([faculty], { free: 'true' })).toEqual(
          dateIds(freeTalk, freeWorkshop),
        );
        expect(
          await ids([faculty], { category: 'TALK', free: 'true' }),
        ).toEqual(dateIds(freeTalk));
        expect((await get('month', { month, category: 'PARTY' })).status).toBe(
          400,
        );
      });

      it('Horario by the start time in Jujuy', async () => {
        const faculty = await fx.newFaculty();
        const nine = await fx.seedEvent(faculty, { dates: on(6, 9) });
        const one = await fx.seedEvent(faculty, { dates: on(6, 13) });
        // 22:00 in Jujuy is 01:00 UTC of the next day, still noche.
        const ten = await fx.seedEvent(faculty, { dates: on(6, 22) });

        expect(await ids([faculty], { time: 'morning' })).toEqual(
          dateIds(nine),
        );
        expect(await ids([faculty], { time: 'afternoon' })).toEqual(
          dateIds(one),
        );
        expect(await ids([faculty], { time: 'night' })).toEqual(dateIds(ten));
      });

      it('Esta semana and Fin de semana, within the month asked for', () =>
        at(wednesdayNoon(YEAR), async () => {
          const now = new Date();
          const week = thisWeekRange(now);
          const weekend = weekendRange(now);
          const faculty = await fx.newFaculty();
          const seedAt = (startsAt: Date) =>
            fx.seedEvent(faculty, { dates: [{ startsAt }] });
          // Today at 12:00 in Jujuy, already past or not.
          const today = await seedAt(shift(week.from, 12 * HOUR_MS));
          const nextMonday = await seedAt(shift(week.to, 12 * HOUR_MS));
          const saturday = await seedAt(shift(weekend.from, 12 * HOUR_MS));
          const beforeWeekend = await seedAt(
            shift(weekend.from, -12 * HOUR_MS),
          );
          const monthOfDay = (instant: Date) => jujuyDay(instant).slice(0, 7);

          const inWeek = probe(
            await calendar({
              month: monthOfDay(today.dates[0].startsAt),
              when: 'week',
            }),
            faculty,
          ).flatMap((day) => day.ids);
          const inWeekend = probe(
            await calendar({
              month: monthOfDay(saturday.dates[0].startsAt),
              when: 'weekend',
            }),
            faculty,
          ).flatMap((day) => day.ids);

          expect(inWeek).toContain(today.dates[0].id);
          expect(inWeek).not.toContain(nextMonday.dates[0].id);
          expect(inWeekend).toContain(saturday.dates[0].id);
          expect(inWeekend).not.toContain(nextMonday.dates[0].id);
          expect(inWeekend).not.toContain(beforeWeekend.dates[0].id);
          expect((await get('month', { when: 'month' })).status).toBe(400);
        }));

      it('«Mi facultad and audiencia», and it needs a facultad', async () => {
        const mine = await fx.newFaculty('FI');
        const other = await fx.newFaculty('FCE');
        const viewer = await fx.studentOf(mine);
        const ownFaculty = await fx.seedEvent(mine, {
          audience: 'FACULTY',
          dates: on(10, 9),
        });
        const otherUniversity = await fx.seedEvent(other, {
          audience: 'UNIVERSITY',
          dates: on(10, 10),
        });
        await fx.seedEvent(other, { audience: 'FACULTY', dates: on(10, 11) });
        const ownUniversity = await fx.seedEvent(mine, {
          audience: 'UNIVERSITY',
          dates: on(11),
        });
        const otherOpen = await fx.seedEvent(other, {
          audience: 'OPEN',
          dates: on(12),
        });

        expect(await ids([mine, other], { mine: 'true' }, viewer)).toEqual(
          dateIds(ownFaculty, otherUniversity, ownUniversity, otherOpen),
        );
        expect((await get('month', { month, mine: 'true' })).status).toBe(400);
        expect(
          (await get('month', { month, mine: 'true' }, await fx.studentOf()))
            .status,
        ).toBe(400);
        expect(
          (
            await get('month', {
              month,
              mine: 'true',
              faculty: fiUnju.id,
            })
          ).status,
        ).toBe(200);
      });

      it('Guardados and «Me interesan» show only the viewer’s eventos, and need a session', async () => {
        const faculty = await fx.newFaculty();
        const viewer = await fx.studentOf();
        const saved = await fx.seedEvent(faculty, { dates: on(15) });
        const marked = await fx.seedEvent(faculty, {
          interestCount: 1,
          dates: on(16),
        });
        await fx.seedEvent(faculty, { dates: on(17) });
        await fx.saveAll(viewer.id, [saved]);
        await fx.markInterest(viewer.id, marked);

        expect(await ids([faculty], { saved: 'true' }, viewer)).toEqual(
          dateIds(saved),
        );
        expect(await ids([faculty], { interested: 'true' }, viewer)).toEqual(
          dateIds(marked),
        );
        expect(
          await ids([faculty], { saved: 'true', interested: 'true' }, viewer),
        ).toEqual([]);
        expect((await get('month', { month, saved: 'true' })).status).toBe(401);
        expect((await get('month', { month, interested: 'true' })).status).toBe(
          401,
        );
      });

      it('refuses an unknown facultad, a cursor and unknown parameters', async () => {
        expect(
          (await get('month', { month, faculty: randomUUID() })).status,
        ).toBe(400);
        expect((await get('month', { month, cursor: 'x' })).status).toBe(400);
        expect((await get('month', { month, order: 'title' })).status).toBe(
          400,
        );
      });
    });
  });
});
