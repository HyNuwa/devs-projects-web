import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { isUpcomingFecha } from '../src/modules/events/event-rules';
import { FI_UNJU_FACULTY_ID } from '../src/modules/institutions/institutions.constants';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  type EventEntry,
  eventFixtures,
  type Faculty,
  type SeededEvent,
} from './fixtures/events';
import { bearer, createE2eApp, type E2eUser } from './support/e2e-app';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);
const iso = (date: Date) => date.toISOString();
/** A word no row of another run or file can hold. */
const token = () => `zev${randomUUID().replaceAll('-', '').slice(0, 10)}`;

type EventSuggestion = {
  kind: 'EVENT';
  id: string;
  title: string;
  category: string;
  faculty: Faculty;
  nextDate: { id: string; startsAt: string; endsAt: string | null };
};
type Suggestions = {
  subjects: { id: string }[];
  materials: { id: string }[];
  events: EventSuggestion[];
};
type Portada = { faculty: Faculty | null; entries: EventEntry[] };

/**
 * Eventos in search and the Portada block (openspec events/discovery «Only
 * public eventos are shown», «Eventos in search» and «Portada block»). The e2e
 * database keeps the rows of every earlier run, so every search uses words of
 * its own, and every Portada viewer studies in facultades of their own.
 */
describe('Eventos in discovery (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let fx: Awaited<ReturnType<typeof eventFixtures>>;
  const subjectIds: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createE2eApp());
    fx = await eventFixtures(prisma);
  });

  afterAll(async () => {
    await prisma.subject.deleteMany({ where: { id: { in: subjectIds } } });
    await app.close();
  });

  const api = () => request(app.getHttpServer());

  async function suggest(q: string, params: Record<string, string> = {}) {
    const response = await api()
      .get('/api/v1/discovery/suggestions')
      .query({ q, ...params });
    expect(response.status).toBe(200);
    return response.body as Suggestions;
  }

  function portada(params: Record<string, string> = {}, viewer?: E2eUser) {
    const call = api().get('/api/v1/discovery/upcoming-events').query(params);
    return viewer ? call.set('Authorization', bearer(app, viewer)) : call;
  }

  async function portadaOf(
    params: Record<string, string> = {},
    viewer?: E2eUser,
  ) {
    const response = await portada(params, viewer);
    expect(response.status).toBe(200);
    return response.body as Portada;
  }

  const suggestionOf = (
    event: SeededEvent,
    faculty: Faculty,
    date = event.dates[0],
  ): EventSuggestion => ({
    kind: 'EVENT',
    id: event.id,
    title: event.title,
    category: 'TALK',
    faculty,
    nextDate: {
      id: date.id,
      startsAt: iso(date.startsAt),
      endsAt: date.endsAt && iso(date.endsAt),
    },
  });

  const entryOf = (
    event: SeededEvent,
    faculty: Faculty,
    date = event.dates[0],
  ): EventEntry => ({
    eventId: event.id,
    dateId: date.id,
    startsAt: iso(date.startsAt),
    endsAt: date.endsAt && iso(date.endsAt),
    title: event.title,
    category: 'TALK',
    faculty,
    cover: null,
    modality: 'IN_PERSON',
    place: 'Aula 15',
    interestCount: 0,
    isFree: false,
    nearby: false,
  });

  const byStart = (entries: { startsAt: string }[]) =>
    entries.every(
      (entry, i) => i === 0 || entries[i - 1].startsAt <= entry.startsAt,
    );

  describe('GET /discovery/suggestions, the events group', () => {
    it('finds «Jornada de Programación Competitiva» without the accent and in capitals', async () => {
      const word = token();
      const faculty = await fx.newFaculty();
      const event = await fx.seedEvent(faculty, {
        title: `Jornada de Programación Competitiva ${word}`,
      });

      for (const q of [
        `programacion competitiva ${word}`,
        `PROGRAMACIÓN COMPETITIVA ${word.toUpperCase()}`,
      ]) {
        const { events } = await suggest(q);
        expect(events).toEqual([suggestionOf(event, faculty)]);
      }
    });

    it('finds «Jūdō» in a description by «judo» and by «Jūdō», folded like the title', async () => {
      const word = token();
      const faculty = await fx.newFaculty();
      const event = await fx.seedEvent(faculty, {
        title: `Torneo ${word}`,
        description: `Una tarde de Jūdō   ${word.toUpperCase()} para todas las carreras.`,
      });

      for (const q of [`judo ${word}`, `Jūdō ${word}`]) {
        const { events } = await suggest(q);
        expect(events, q).toEqual([suggestionOf(event, faculty)]);
      }
    });

    it('«Symbols in the title»: finds «C^2 Hack» by «c^2», keeping the symbol', async () => {
      const word = token();
      const faculty = await fx.newFaculty();
      const event = await fx.seedEvent(faculty, { title: `C^2 Hack ${word}` });
      await fx.seedEvent(faculty, { title: `C2 Hack ${word}` });

      for (const q of [
        `c^2 hack ${word}`,
        `C^2   HACK ${word.toUpperCase()}`,
      ]) {
        const { events } = await suggest(q);
        expect(events, q).toEqual([suggestionOf(event, faculty)]);
      }
    });

    it('«Query of only a symbol»: «^» finds only the eventos whose title or description holds it', async () => {
      const faculty = await fx.newFaculty();
      await fx.seedEvent(faculty, { title: `Feria ${token()}` });

      const none = await suggest('^', { facultyId: faculty.id });
      expect(none.events).toEqual([]);

      const inDescription = await fx.seedEvent(faculty, {
        description:
          'Resolvemos x^2 + y^2 entre todas las carreras de la facultad.',
      });
      const some = await suggest('^', { facultyId: faculty.id });
      expect(some.events).toEqual([suggestionOf(inDescription, faculty)]);
    });

    it('finds no eventos for a query that is empty once accents are dropped', async () => {
      const faculty = await fx.newFaculty();
      await fx.seedEvent(faculty, { title: `Feria ${token()}` });

      // A lone combining acute accent.
      const { events } = await suggest('\u0301', { facultyId: faculty.id });
      expect(events).toEqual([]);
    });

    it('finds a description-only match after the title matches, and keeps the group limit', async () => {
      const word = token();
      const faculty = await fx.newFaculty();
      const later = await fx.seedEvent(faculty, {
        title: `Robótica ${word} avanzada`,
        dates: [{ startsAt: inDays(5) }],
      });
      const sooner = await fx.seedEvent(faculty, {
        title: `Robótica ${word} inicial`,
        dates: [{ startsAt: inDays(3) }],
      });
      const inDescription = await fx.seedEvent(faculty, {
        description: `Una tarde de ROBÓTICA   ${word.toUpperCase()}\npara todas las carreras.`,
        dates: [{ startsAt: inDays(1) }],
      });

      const { events } = await suggest(`robotica ${word}`);
      expect(events).toEqual([
        suggestionOf(sooner, faculty),
        suggestionOf(later, faculty),
        suggestionOf(inDescription, faculty),
      ]);

      const limited = await suggest(`robotica ${word}`, { limit: '2' });
      expect(limited.events.map(({ id }) => id)).toEqual([sooner.id, later.id]);
    });

    it('never shows past, non-public or deleted eventos', async () => {
      const word = token();
      const faculty = await fx.newFaculty();
      const title = (n: number) => `Feria ${word} ${n}`;
      const shown = await fx.seedEvent(faculty, { title: title(0) });
      await fx.seedEvent(faculty, {
        title: title(1),
        dates: [{ startsAt: inDays(-2), endsAt: inDays(-1) }],
      });
      await fx.seedEvent(faculty, {
        title: title(2),
        dates: [{ startsAt: hoursAgo(4) }],
      });
      for (const [n, status] of (
        ['PENDING_REVIEW', 'REJECTED', 'REMOVED'] as const
      ).entries()) {
        await fx.seedEvent(faculty, { title: title(3 + n), status });
      }
      await fx.seedEvent(faculty, {
        title: title(6),
        status: 'HIDDEN',
        hiddenAt: hoursAgo(1),
      });
      await fx.seedEvent(faculty, { title: title(7), deletedAt: new Date() });

      const { events } = await suggest(`feria ${word}`);
      expect(events).toEqual([suggestionOf(shown, faculty)]);
    });

    it('lists an evento with several upcoming fechas once, with its next fecha', async () => {
      const word = token();
      const faculty = await fx.newFaculty();
      const event = await fx.seedEvent(faculty, {
        title: `Ciclo ${word}`,
        dates: [
          { startsAt: inDays(9), endsAt: inDays(9.1) },
          { startsAt: inDays(-3) },
          { startsAt: inDays(2), endsAt: inDays(2.1) },
        ],
      });

      const { events } = await suggest(`ciclo ${word}`);
      expect(events).toEqual([suggestionOf(event, faculty, event.dates[1])]);
    });

    it('keeps only eventos of the facultad when the query carries one', async () => {
      const word = token();
      const mine = await fx.newFaculty();
      const other = await fx.newFaculty();
      const kept = await fx.seedEvent(mine, {
        title: `Hackatón ${word} A`,
        dates: [{ startsAt: inDays(3) }],
      });
      const dropped = await fx.seedEvent(other, {
        title: `Hackatón ${word} B`,
        dates: [{ startsAt: inDays(1) }],
      });

      const filtered = await suggest(`hackaton ${word}`, {
        facultyId: mine.id,
      });
      expect(filtered.events).toEqual([suggestionOf(kept, mine)]);

      const all = await suggest(`hackaton ${word}`);
      expect(all.events).toEqual([
        suggestionOf(dropped, other),
        suggestionOf(kept, mine),
      ]);
    });

    it('keeps the materia and material groups as they were', async () => {
      const word = token();
      const faculty = await fx.newFaculty();
      const subject = await prisma.subject.create({
        data: {
          facultyId: faculty.id,
          name: `Materia ${word}`,
          searchKey: `materia ${word}`,
        },
        select: { id: true },
      });
      subjectIds.push(subject.id);

      const body = await suggest(word);
      expect(Object.keys(body).sort()).toEqual([
        'classifieds',
        'events',
        'materials',
        'subjects',
      ]);
      expect(body.subjects).toEqual([
        {
          kind: 'SUBJECT',
          id: subject.id,
          name: `Materia ${word}`,
          code: null,
          faculty: expect.objectContaining(faculty) as Faculty,
        },
      ]);
      expect(body.materials).toEqual([]);
      expect(body.events).toEqual([]);
    });
    it('keeps searching materias by their stored key, where «^» is dropped', async () => {
      const word = token();
      const faculty = await fx.newFaculty();
      const subject = await prisma.subject.create({
        data: {
          facultyId: faculty.id,
          name: `Materia C^2 ${word}`,
          searchKey: `materia c2 ${word}`,
        },
        select: { id: true },
      });
      subjectIds.push(subject.id);

      const body = await suggest(`Materia C^2 ${word}`);
      expect(body.subjects.map(({ id }) => id)).toEqual([subject.id]);
    });
  });

  describe('GET /discovery/upcoming-events, the Portada block', () => {
    it('shows an FI student the next 3 of 5 upcoming eventos of their facultad', async () => {
      const faculty = await fx.newFaculty('FI');
      const student = await fx.studentOf(faculty);
      const events: SeededEvent[] = [];
      for (const days of [4, 1, 5, 2, 3]) {
        events.push(
          await fx.seedEvent(faculty, { dates: [{ startsAt: inDays(days) }] }),
        );
      }
      // Sooner, but of another facultad.
      await fx.seedEvent(await fx.newFaculty(), {
        dates: [{ startsAt: inDays(0.5) }],
      });

      const body = await portadaOf({}, student);
      expect(body).toEqual({
        faculty,
        entries: [events[1], events[3], events[4]].map((event) =>
          entryOf(event, faculty),
        ),
      });
    });

    it('gives one slot per evento, with its next fecha, and leaves out past and non-public eventos', async () => {
      const faculty = await fx.newFaculty();
      const student = await fx.studentOf(faculty);
      await fx.seedEvent(faculty, {
        dates: [{ startsAt: inDays(-2), endsAt: inDays(-1) }],
      });
      for (const status of ['PENDING_REVIEW', 'REJECTED', 'REMOVED'] as const) {
        await fx.seedEvent(faculty, {
          status,
          dates: [{ startsAt: inDays(0.2) }],
        });
      }
      await fx.seedEvent(faculty, {
        status: 'HIDDEN',
        hiddenAt: hoursAgo(1),
        dates: [{ startsAt: inDays(0.3) }],
      });
      await fx.seedEvent(faculty, {
        deletedAt: new Date(),
        dates: [{ startsAt: inDays(0.4) }],
      });
      // One past fecha and two upcoming ones; by start, the next is `dates[1]`.
      const twice = await fx.seedEvent(faculty, {
        dates: [
          { startsAt: inDays(2) },
          { startsAt: inDays(-1) },
          { startsAt: inDays(1) },
        ],
      });
      const third = await fx.seedEvent(faculty, {
        dates: [{ startsAt: inDays(3) }],
      });
      const fourth = await fx.seedEvent(faculty, {
        dates: [{ startsAt: inDays(4) }],
      });
      await fx.seedEvent(faculty, { dates: [{ startsAt: inDays(5) }] });

      const { entries } = await portadaOf({}, student);
      expect(entries).toEqual([
        entryOf(twice, faculty, twice.dates[1]),
        entryOf(third, faculty),
        entryOf(fourth, faculty),
      ]);
    });

    it('names the first facultad of a student of several, and mixes their eventos by start', async () => {
      const first = await fx.newFaculty('FA');
      const second = await fx.newFaculty('FB');
      const student = await fx.studentOf(first, second);
      await prisma.userStudyPlan.updateMany({
        where: {
          userId: student.id,
          studyPlan: { career: { facultyId: second.id } },
        },
        data: { createdAt: new Date(Date.now() + 60_000) },
      });
      const a = await fx.seedEvent(first, { dates: [{ startsAt: inDays(2) }] });
      const b = await fx.seedEvent(second, {
        dates: [{ startsAt: inDays(1) }],
      });

      expect(await portadaOf({}, student)).toEqual({
        faculty: first,
        entries: [entryOf(b, second), entryOf(a, first)],
      });
    });

    it('answers an empty block for a facultad without upcoming eventos', async () => {
      const faculty = await fx.newFaculty();
      const student = await fx.studentOf(faculty);
      await fx.seedEvent(faculty, {
        dates: [{ startsAt: inDays(-2), endsAt: inDays(-1) }],
      });
      await fx.seedEvent(faculty, { status: 'PENDING_REVIEW' });

      expect(await portadaOf({}, student)).toEqual({ faculty, entries: [] });
    });

    it('takes the facultad from the device parameter when signed out', async () => {
      const fiUnju = await prisma.faculty.findUniqueOrThrow({
        where: { id: FI_UNJU_FACULTY_ID },
        select: { id: true, name: true, shortName: true },
      });
      await fx.seedEvent(fiUnju, { dates: [{ startsAt: inDays(0.5) }] });

      const { faculty, entries } = await portadaOf({
        faculty: fiUnju.shortName,
      });
      expect(faculty).toEqual(fiUnju);
      expect(entries.length).toBeGreaterThan(0);
      expect(entries.length).toBeLessThanOrEqual(3);
      expect(entries.every((entry) => entry.faculty.id === fiUnju.id)).toBe(
        true,
      );
      expect(byStart(entries)).toBe(true);
    });

    it('shows a signed-out visitor without a facultad the next eventos of the universidad', async () => {
      await fx.seedEvent(await fx.newFaculty(), {
        dates: [{ startsAt: inDays(0.5) }],
      });

      const { faculty, entries } = await portadaOf();
      expect(faculty).toBeNull();
      expect(entries.length).toBeGreaterThan(0);
      expect(entries.length).toBeLessThanOrEqual(3);
      expect(byStart(entries)).toBe(true);
      for (const entry of entries) {
        expect(
          isUpcomingFecha(
            {
              startsAt: new Date(entry.startsAt),
              endsAt: entry.endsAt === null ? null : new Date(entry.endsAt),
            },
            new Date(),
          ),
        ).toBe(true);
        expect(entry.nearby).toBe(false);
      }
    });

    it('refuses an unknown facultad', async () => {
      const response = await portada({
        faculty: `ZZ${randomUUID().slice(0, 8)}`,
      });
      expect(response.status).toBe(400);
    });
  });
});
