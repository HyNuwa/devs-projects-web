/**
 * Accounts and data of the eventos UI tests (tests/eventos.e2e.ts), written on
 * the e2e database through the guarded client of `seed-e2e.ts`. Nothing here
 * touches the database at import: e2e.config.ts imports the accounts.
 */
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

import {
  jujuyDateTimeLabel,
  jujuyDayKey,
  normalizeEventTitle,
  weekendRange,
} from '../../apps/backend/src/modules/events/event-rules.ts';
import { BACKEND_DIR } from './e2e-env.ts';
import { db, seedFaculty } from './seed-e2e.ts';

export { jujuyDateTimeLabel, jujuyDayKey };

// bcrypt is one of the backend's dependencies, as in `seedAdmin`.
const backendRequire = createRequire(`${BACKEND_DIR}package.json`);

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
/** Well past the 7 days that send a new account's evento to revisión previa. */
const ESTABLISHED_ACCOUNT_AGE_MS = 30 * DAY_MS;

/**
 * Two USER accounts, verified, older than seven days and never sanctioned:
 * the author of the eventos and a second student. e2e.config.ts declares each
 * under its key as a credential.
 */
export const EVENT_ACCOUNTS = {
  'event-author': {
    email: 'e2e-ui-event-author@devsproject.test',
    username: 'e2e_ui_event_author',
    displayName: 'Autora Eventos E2E',
  },
  'event-student': {
    email: 'e2e-ui-event-student@devsproject.test',
    username: 'e2e_ui_event_student',
    displayName: 'Estudiante Eventos E2E',
  },
} as const;

export type EventAccount = keyof typeof EVENT_ACCOUNTS;

/**
 * `E2E_USER_<NAME>_PASSWORD`, the variable the runner reads for the
 * credential, or a local default, as `adminPassword` in e2e-env.ts.
 */
export function eventAccountPassword(account: EventAccount) {
  const variable = `E2E_USER_${account.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_PASSWORD`;
  return process.env[variable] ?? `e2e-ui-${account}-pass`;
}

type Id = { id: string };

type StoredEvent = {
  id: string;
  authorId: string;
  title: string;
  status: string;
  category: string;
  audience: string;
  modality: string;
  place: string | null;
  interestCount: number;
  dates: { id: string; startsAt: Date; endsAt: Date | null }[];
};

/** The models these tests write, on the same guarded client as `db()`. */
type EventosDb = {
  user: {
    create(args: unknown): Promise<Id>;
    findUniqueOrThrow(args: unknown): Promise<Id>;
    deleteMany(args: unknown): Promise<{ count: number }>;
  };
  career: {
    create(args: unknown): Promise<Id & { studyPlans: Id[] }>;
    delete(args: unknown): Promise<Id>;
  };
  userStudyPlan: { create(args: unknown): Promise<Id> };
  event: {
    create(args: unknown): Promise<Id & { dates: Id[] }>;
    findUniqueOrThrow(args: unknown): Promise<StoredEvent>;
    findMany(args: unknown): Promise<StoredEvent[]>;
    deleteMany(args: unknown): Promise<{ count: number }>;
  };
  eventInterest: {
    create(args: unknown): Promise<unknown>;
    count(args: unknown): Promise<number>;
  };
};

const eventosDb = () => db() as unknown as EventosDb;

const storedEventSelect = {
  id: true,
  authorId: true,
  title: true,
  status: true,
  category: true,
  audience: true,
  modality: true,
  place: true,
  interestCount: true,
  dates: { select: { id: true, startsAt: true, endsAt: true }, orderBy: { startsAt: 'asc' } },
};

/**
 * Creates `account` as a new row: role USER, verified, established, never
 * silenced or suspended. It never updates an account that already exists, so
 * every run needs a freshly provisioned, disposable `_e2e` database: when the
 * email or username is taken, by an earlier run or by a concurrent create,
 * the unique constraint refuses it and this throws without changing anything.
 * The error names the account key only, never the values sent.
 */
export async function seedEventAccount(account: EventAccount) {
  const { email, username, displayName } = EVENT_ACCOUNTS[account];
  const bcrypt = backendRequire('bcrypt') as {
    hash(value: string, rounds: number): Promise<string>;
  };
  const passwordHash = await bcrypt.hash(eventAccountPassword(account), 12);
  try {
    return await eventosDb().user.create({
      data: {
        email,
        username,
        displayName,
        passwordHash,
        role: 'USER',
        emailVerified: true,
        createdAt: new Date(Date.now() - ESTABLISHED_ACCOUNT_AGE_MS),
      },
      select: { id: true },
    });
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    throw new Error(
      code === 'P2002'
        ? `The "${account}" account already exists: run the eventos UI tests on a freshly provisioned, disposable _e2e database.`
        : `Could not create the "${account}" account${typeof code === 'string' ? ` (${code})` : ''}.`,
    );
  }
}

/** The instant `days` from now, on a whole minute so the form's time fields hold it exactly. */
export function inDays(days: number) {
  return new Date(Math.floor((Date.now() + days * DAY_MS) / MINUTE_MS) * MINUTE_MS);
}

/** The Jujuy calendar day `days` from now, `YYYY-MM-DD`, as the Día field takes it. */
export function jujuyDayIn(days: number) {
  return jujuyDayKey(new Date(Date.now() + days * DAY_MS));
}

/**
 * How long the Fin de semana test runs after seeding, at most: the server reads
 * the real clock, so a run that crosses Sunday 24:00 in Jujuy would see the
 * next weekend. Half of the default 120 s attempt deadline.
 */
const WEEKEND_TEST_MARGIN_MS = 60_000;

/** Blocks the test process for `ms`, without a busy loop. */
function sleepSync(ms: number) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * A fecha inside the current Fin de semana (its Sunday from 18:00 in Jujuy,
 * ending exactly at the following Monday 00:00, the weekend's end) and one on
 * that Monday, from the backend's own `weekendRange`, which already covers a
 * run on a Saturday or a Sunday. The weekend fecha stays upcoming (`endsAt >
 * now`) until the last instant of Sunday. Seeding keeps away from that
 * boundary: within `WEEKEND_TEST_MARGIN_MS` of it, it waits until the week has
 * turned and seeds the next weekend, so the whole test sees one weekend.
 */
export function weekendFechas() {
  let now = new Date();
  const untilWeekEnd = weekendRange(now).to.getTime() - now.getTime();
  if (untilWeekEnd < WEEKEND_TEST_MARGIN_MS) {
    sleepSync(untilWeekEnd + 1_000);
    now = new Date();
  }
  const { to: monday } = weekendRange(now);
  return {
    weekend: {
      startsAt: new Date(monday.getTime() - 6 * HOUR_MS),
      endsAt: monday,
    },
    weekday: { startsAt: new Date(monday.getTime() + 18 * HOUR_MS) },
  };
}

export type EventFechaSeed = { startsAt: Date; endsAt?: Date };

export type EventSeed = {
  author: EventAccount;
  title: string;
  fechas: EventFechaSeed[];
  place?: string;
  /** Accounts of their own that already marked Me interesa. */
  interested?: number;
};

async function accountId(account: EventAccount) {
  const { id } = await eventosDb().user.findUniqueOrThrow({
    where: { email: EVENT_ACCOUNTS[account].email },
    select: { id: true },
  });
  return id;
}

/**
 * One test's own universidad, facultad and published carrera, with every
 * evento, enrollment and extra account the test adds there. `cleanup` removes
 * exactly those: the eventos of this facultad (the one published from the form
 * too), the carrera with its plan and enrollments, and the extra accounts. A
 * hard delete, since a soft-deleted evento still counts toward the author's 5
 * eventos per day.
 */
export async function openEventosScope() {
  const { tag, facultyId } = await seedFaculty();
  const career = await eventosDb().career.create({
    data: {
      facultyId,
      name: `Carrera UI ${tag}`,
      code: `CUI${tag}`,
      status: 'PUBLISHED',
      studyPlans: { create: { name: `Plan UI ${tag}`, code: `PUI${tag}`, duration: 5 } },
    },
    select: { id: true, studyPlans: { select: { id: true } } },
  });
  const studyPlanId = career.studyPlans[0].id;
  const extraAccounts: string[] = [];

  return {
    tag,
    facultyId,
    /** The facultad as the evento form's Facultad select lists it. */
    facultyOption: `Facultad UI ${tag} · UI${tag}`,

    accountId,

    /** Declares this facultad's carrera for `account`, so the listing puts its eventos first. */
    async enroll(account: EventAccount) {
      await eventosDb().userStudyPlan.create({
        data: { userId: await accountId(account), studyPlanId },
        select: { id: true },
      });
    },

    /** A published, free, presencial Taller of this facultad for Toda la UNJu. */
    async seedEvent({ author, title, fechas, place = 'Aula 15', interested = 0 }: EventSeed) {
      const event = await eventosDb().event.create({
        data: {
          authorId: await accountId(author),
          facultyId,
          title,
          normalizedTitle: normalizeEventTitle(title),
          description: 'Un evento de prueba de los tests de interfaz de eventos.',
          category: 'WORKSHOP',
          audience: 'UNIVERSITY',
          modality: 'IN_PERSON',
          place,
          isFree: true,
          status: 'PUBLISHED',
          interestCount: interested,
          dates: {
            create: fechas.map(({ startsAt, endsAt }) => ({ startsAt, endsAt: endsAt ?? null })),
          },
        },
        select: { id: true, dates: { select: { id: true }, orderBy: { startsAt: 'asc' } } },
      });
      for (let index = 0; index < interested; index += 1) {
        const suffix = randomUUID().slice(0, 8);
        const user = await eventosDb().user.create({
          data: {
            username: `e2e_ui_${suffix}`,
            email: `e2e_ui_${suffix}@devsproject.test`,
            passwordHash: 'x',
            emailVerified: true,
          },
          select: { id: true },
        });
        extraAccounts.push(user.id);
        await eventosDb().eventInterest.create({ data: { eventId: event.id, userId: user.id } });
      }
      return event;
    },

    /** Every evento of this facultad, with its fechas by start. */
    eventsOfFaculty() {
      return eventosDb().event.findMany({ where: { facultyId }, select: storedEventSelect });
    },

    storedEvent(id: string) {
      return eventosDb().event.findUniqueOrThrow({ where: { id }, select: storedEventSelect });
    },

    /** The stored count, the stored marks, and whether `account` is among them. */
    async interestOf(eventId: string, account: EventAccount) {
      const userId = await accountId(account);
      const [{ interestCount }, marks, own] = await Promise.all([
        eventosDb().event.findUniqueOrThrow({
          where: { id: eventId },
          select: { interestCount: true },
        }),
        eventosDb().eventInterest.count({ where: { eventId } }),
        eventosDb().eventInterest.count({ where: { eventId, userId } }),
      ]);
      return { interestCount, marks, marked: own === 1 };
    },

    async cleanup() {
      await eventosDb().event.deleteMany({ where: { facultyId } });
      await eventosDb().career.delete({ where: { id: career.id }, select: { id: true } });
      await eventosDb().user.deleteMany({ where: { id: { in: extraAccounts } } });
    },
  };
}

export type EventosScope = Awaited<ReturnType<typeof openEventosScope>>;
