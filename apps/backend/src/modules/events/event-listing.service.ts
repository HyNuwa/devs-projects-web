import { tagSearchKey } from '../../common/tags/publication-tags';
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { UNJU_UNIVERSITY_ID } from '../institutions/institutions.constants';
import type {
  EventFiltersQueryDto,
  ListEventsQueryDto,
  MonthEventsQueryDto,
  ViewerFacultyQueryDto,
} from './dto/list-events-query.dto';
import {
  filterConditions,
  eventTagMatches,
  instantSql as at,
  nextUpcomingSql,
  ownFacultySql,
  searchKeySql,
  selectEntries,
  toEntry,
  upcomingSql,
} from './event-entries';
import {
  jujuyDayKey,
  jujuyMonth,
  jujuyMonthRange,
  monthKey,
  normalizeEventTitle,
} from './event-rules';
import type { SessionUser } from './optional-session.guard';

export const EVENT_LISTING_PAGE_SIZE = 20;
/** The Portada block shows up to this many upcoming fechas. */
export const PORTADA_EVENTS_SIZE = 3;
/** A month answers at most this many fechas, the earliest first. */
export const MONTH_LIMIT = 1000;
/** The Destacado looks at fechas starting in `[now, now + 7 days)`. */
export const FEATURED_WINDOW_MS = 7 * 24 * 3_600_000;

/** The keyset of the last entry of a page, valid for the same viewer and filters. */
type Cursor = {
  facultyFirst: boolean;
  own: boolean;
  startsAt: Date;
  dateId: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INVALID_CURSOR =
  'cursor: el cursor no es válido; volvé a cargar el listado';

function encodeCursor({ facultyFirst, own, startsAt, dateId }: Cursor) {
  const payload = {
    f: facultyFirst,
    o: own,
    s: startsAt.toISOString(),
    i: dateId,
  };
  return Buffer.from(JSON.stringify(payload)).toString('base64url');
}

function decodeCursor(raw: string): Cursor {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    // Reported below like any other malformed cursor.
  }
  const { f, o, s, i } = (
    typeof parsed === 'object' && parsed !== null ? parsed : {}
  ) as Record<string, unknown>;
  if (
    typeof f !== 'boolean' ||
    typeof o !== 'boolean' ||
    (o && !f) ||
    typeof s !== 'string' ||
    Number.isNaN(Date.parse(s)) ||
    typeof i !== 'string' ||
    !UUID.test(i)
  ) {
    throw new BadRequestException([INVALID_CURSOR]);
  }
  return { facultyFirst: f, own: o, startsAt: new Date(s), dateId: i };
}

/**
 * The eventos listing (openspec events/discovery «Eventos listing» and
 * «Listing filters», design «Listing query»): one entry per upcoming fecha of
 * every public evento, the viewer's facultades first, then by start. It also
 * answers the Destacado («Destacado») and the month calendar («Month calendar»).
 */
@Injectable()
export class EventListingService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    viewer: SessionUser | null,
    query: ListEventsQueryDto,
    now = new Date(),
  ) {
    const { faculties, own } = await this.filterScope(viewer, query);
    const facultyFirst = faculties.length > 0;
    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    if (cursor && cursor.facultyFirst !== facultyFirst) {
      throw new BadRequestException([INVALID_CURSOR]);
    }

    const conditions = [
      ...filterConditions(query, { viewerId: viewer?.id, own, now }),
      upcomingSql(now),
    ];
    if (cursor) {
      const after = Prisma.sql`(d.starts_at, d.id) > (${at(cursor.startsAt)}, ${cursor.dateId}::uuid)`;
      conditions.push(
        !facultyFirst
          ? after
          : cursor.own
            ? Prisma.sql`(NOT ${own} OR ${after})`
            : Prisma.sql`(NOT ${own} AND ${after})`,
      );
    }

    const rows = await selectEntries(this.prisma, {
      own,
      where: conditions,
      orderBy: Prisma.sql`own DESC, d.starts_at, d.id`,
      limit: EVENT_LISTING_PAGE_SIZE + 1,
    });

    const page = rows.slice(0, EVENT_LISTING_PAGE_SIZE);
    const last = page.at(-1);
    return {
      items: page.map((row) => toEntry(row, facultyFirst)),
      nextCursor:
        rows.length > EVENT_LISTING_PAGE_SIZE && last
          ? encodeCursor({
              facultyFirst,
              own: last.own,
              startsAt: last.startsAt,
              dateId: last.dateId,
            })
          : null,
    };
  }

  /**
   * The public evento with the most Me interesa among those with a fecha
   * starting in the next 7 days; ties go to the earliest such fecha, then to
   * the lower evento id. Its entry is that earliest fecha.
   */
  async featured(
    viewer: SessionUser | null,
    query: ViewerFacultyQueryDto,
    now = new Date(),
  ) {
    const faculties = await this.viewerFaculties(viewer?.id, query.faculty);
    const own = ownFacultySql(faculties);
    const windowEnd = new Date(now.getTime() + FEATURED_WINDOW_MS);
    // Ordered by count first, the first row is the winner's earliest fecha.
    const [row] = await selectEntries(this.prisma, {
      own,
      where: [
        ...filterConditions({}, { own, now }),
        Prisma.sql`d.starts_at >= ${at(now)} AND d.starts_at < ${at(windowEnd)}`,
      ],
      orderBy: Prisma.sql`m.interest_count DESC, d.starts_at, m.id, d.id`,
      limit: 1,
    });
    return {
      featured: row ? toEntry(row, faculties.length > 0) : null,
    };
  }

  /**
   * Every fecha of public eventos starting in a Jujuy calendar month, past ones
   * included, grouped by the Jujuy day it starts on, with the listing filters.
   * Only days with fechas are returned, each with all of them by start. A
   * month with more than `MONTH_LIMIT` fechas answers the earliest ones, with
   * `truncated`.
   */
  async month(
    viewer: SessionUser | null,
    query: MonthEventsQueryDto,
    now = new Date(),
  ) {
    const { faculties, own } = await this.filterScope(viewer, query);
    const month = query.month
      ? {
          year: Number(query.month.slice(0, 4)),
          month: Number(query.month.slice(5)),
        }
      : jujuyMonth(now);
    const { from, to } = jujuyMonthRange(month);
    const rows = await selectEntries(this.prisma, {
      own,
      where: [
        ...filterConditions(query, { viewerId: viewer?.id, own, now }),
        Prisma.sql`d.starts_at >= ${at(from)} AND d.starts_at < ${at(to)}`,
      ],
      orderBy: Prisma.sql`d.starts_at, d.id`,
      limit: MONTH_LIMIT + 1,
    });

    const days: { date: string; entries: ReturnType<typeof toEntry>[] }[] = [];
    for (const row of rows.slice(0, MONTH_LIMIT)) {
      const date = jujuyDayKey(row.startsAt);
      if (days.at(-1)?.date !== date) days.push({ date, entries: [] });
      days.at(-1)!.entries.push(toEntry(row, faculties.length > 0));
    }
    return {
      month: monthKey(month),
      days,
      truncated: rows.length > MONTH_LIMIT,
    };
  }

  /**
   * The Portada block («Portada block»): the next public eventos of the
   * viewer's facultades, or of the whole universidad without one, each once
   * with its next upcoming fecha. `faculty` names the block: the viewer's
   * first facultad.
   */
  async upcoming(
    viewer: SessionUser | null,
    query: ViewerFacultyQueryDto,
    now = new Date(),
  ) {
    const faculties = await this.viewerFaculties(viewer?.id, query.faculty);
    const own = ownFacultySql(faculties);
    const [rows, faculty] = await Promise.all([
      selectEntries(this.prisma, {
        own,
        where: [
          ...filterConditions({}, { own, now }),
          upcomingSql(now),
          nextUpcomingSql(now),
          ...(faculties.length > 0 ? [own] : []),
        ],
        orderBy: Prisma.sql`d.starts_at, d.id`,
        limit: PORTADA_EVENTS_SIZE,
      }),
      faculties.length > 0
        ? this.prisma.faculty.findUniqueOrThrow({
            where: { id: faculties[0] },
            select: { id: true, name: true, shortName: true },
          })
        : null,
    ]);
    return {
      faculty,
      entries: rows.map((row) => toEntry(row, faculties.length > 0)),
    };
  }

  /**
   * Eventos in search («Eventos in search»): public eventos with an upcoming
   * fecha whose title or description holds the query, one per evento with its
   * next fecha; title matches first, then by that fecha. The query is folded
   * with `normalizeEventTitle`, as the stored title is, so symbols are kept; a
   * query empty once folded finds nothing. With `facultyId`, only eventos of
   * that facultad.
   */
  async search(
    query: string,
    limit: number,
    facultyId?: string,
    now = new Date(),
  ) {
    const searchKey = normalizeEventTitle(query);
    if (searchKey === '') return [];
    const own = ownFacultySql([]);
    const inTitle = Prisma.sql`(strpos(m.normalized_title, ${searchKey}::text) > 0)`;
    const inDescription = Prisma.sql`(strpos(${searchKeySql(Prisma.sql`m.description`)}, ${searchKey}::text) > 0)`;
    const tag = tagSearchKey(query);
    const inTags = tag
      ? eventTagMatches(Prisma.sql`strpos(t.key, ${tag}) > 0`)
      : Prisma.sql`false`;
    const rows = await selectEntries(this.prisma, {
      own,
      where: [
        ...filterConditions({}, { own, now }),
        upcomingSql(now),
        nextUpcomingSql(now),
        Prisma.sql`(${inTitle} OR ${inDescription} OR ${inTags})`,
        ...(facultyId ? [Prisma.sql`m.faculty_id = ${facultyId}::uuid`] : []),
      ],
      orderBy: Prisma.sql`${inTitle} DESC, d.starts_at, m.id`,
      limit,
    });
    return rows.map((row) => ({
      id: row.eventId,
      title: row.title,
      category: row.category,
      faculty: {
        id: row.facultyId,
        name: row.facultyName,
        shortName: row.facultyShortName,
      },
      nextDate: { id: row.dateId, startsAt: row.startsAt, endsAt: row.endsAt },
    }));
  }

  /**
   * The viewer's facultades and the «Listing filters» rules that need them:
   * Guardados and «Me interesan» need a session, Mi facultad a facultad.
   */
  private async filterScope(
    viewer: SessionUser | null,
    query: EventFiltersQueryDto,
  ) {
    if (query.followed && !viewer) {
      throw new UnauthorizedException(
        'Iniciá sesión para ver los organizadores que seguís',
      );
    }
    if ((query.saved || query.interested) && !viewer) {
      throw new UnauthorizedException(
        'Iniciá sesión para ver tus eventos guardados o los que te interesan',
      );
    }
    const faculties = await this.viewerFaculties(viewer?.id, query.faculty);
    if (query.mine && faculties.length === 0) {
      throw new BadRequestException([
        'mine: elegí tu facultad para filtrar por Mi facultad',
      ]);
    }
    return { faculties, own: ownFacultySql(faculties) };
  }

  /**
   * The facultades of the viewer's carreras, in the order the carreras were
   * declared; without carreras, the UNJu facultad chosen on the device, if any.
   */
  private async viewerFaculties(
    userId: string | undefined,
    shortName?: string,
  ) {
    if (userId) {
      const plans = await this.prisma.userStudyPlan.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: {
          studyPlan: { select: { career: { select: { facultyId: true } } } },
        },
      });
      const ids = [
        ...new Set(plans.map((plan) => plan.studyPlan.career.facultyId)),
      ];
      if (ids.length > 0) return ids;
    }
    if (shortName === undefined) return [];
    const faculty = await this.prisma.faculty.findUnique({
      where: {
        universityId_shortName: { universityId: UNJU_UNIVERSITY_ID, shortName },
      },
      select: { id: true },
    });
    if (!faculty) {
      throw new BadRequestException(['faculty: la facultad elegida no existe']);
    }
    return [faculty.id];
  }
}
