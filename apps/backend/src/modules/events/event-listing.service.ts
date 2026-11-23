import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { UNJU_UNIVERSITY_ID } from '../institutions/institutions.constants';
import { publicVisibilitySql } from '../moderation/visibility';
import type { ListEventsQueryDto } from './dto/list-events-query.dto';
import {
  EVENT_TIME_ZONE,
  HORARIO_HOURS,
  type Horario,
  OPEN_FECHA_GRACE_MS,
  thisWeekRange,
  weekendRange,
} from './event-rules';
import type { SessionUser } from './optional-session.guard';

export const EVENT_LISTING_PAGE_SIZE = 20;

/** The keyset of the last entry of a page, valid for the same viewer and filters. */
type Cursor = {
  facultyFirst: boolean;
  own: boolean;
  startsAt: Date;
  dateId: string;
};

type ListingRow = {
  dateId: string;
  eventId: string;
  startsAt: Date;
  endsAt: Date | null;
  title: string;
  category: string;
  modality: string;
  place: string | null;
  interestCount: number;
  isFree: boolean;
  facultyId: string;
  facultyName: string;
  facultyShortName: string;
  cover: string | null;
  own: boolean;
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

const HORARIOS: Record<NonNullable<ListEventsQueryDto['time']>, Horario> = {
  morning: 'MORNING',
  afternoon: 'AFTERNOON',
  night: 'NIGHT',
};

/**
 * The eventos listing (openspec events/discovery «Eventos listing» and
 * «Listing filters», design «Listing query»): one entry per upcoming fecha of
 * every public evento, the viewer's facultades first, then by start.
 */
@Injectable()
export class EventListingService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    viewer: SessionUser | null,
    query: ListEventsQueryDto,
    now = new Date(),
  ) {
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
    const facultyFirst = faculties.length > 0;
    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    if (cursor && cursor.facultyFirst !== facultyFirst) {
      throw new BadRequestException([INVALID_CURSOR]);
    }

    const own = Prisma.sql`(m.faculty_id = ANY(${faculties}::uuid[]))`;
    // The pg adapter sends a Date as a wall clock read in the session zone, as
    // it does when it writes `starts_at`, so comparisons match the stored fechas.
    const at = (instant: Date) => Prisma.sql`${instant}::timestamptz`;
    const graceStart = new Date(now.getTime() - OPEN_FECHA_GRACE_MS);
    const conditions: Prisma.Sql[] = [
      publicVisibilitySql(now),
      Prisma.sql`(d.ends_at > ${at(now)} OR (d.ends_at IS NULL AND d.starts_at > ${at(graceStart)}))`,
    ];
    if (query.when) {
      const range =
        query.when === 'week' ? thisWeekRange(now) : weekendRange(now);
      conditions.push(
        Prisma.sql`d.starts_at >= ${at(range.from)} AND d.starts_at < ${at(range.to)}`,
      );
    }
    if (query.time) {
      const { from, to } = HORARIO_HOURS[HORARIOS[query.time]];
      // The UTC wall clock Prisma wrote, then the Jujuy clock of that instant.
      const hour = Prisma.sql`EXTRACT(HOUR FROM (d.starts_at AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE 'UTC' AT TIME ZONE ${EVENT_TIME_ZONE})`;
      conditions.push(
        Prisma.sql`${hour} >= ${from}::int AND ${hour} < ${to}::int`,
      );
    }
    if (query.category) {
      conditions.push(
        Prisma.sql`m.category::text = ANY(${query.category}::text[])`,
      );
    }
    if (query.free) conditions.push(Prisma.sql`m.is_free`);
    if (query.mine) {
      conditions.push(Prisma.sql`(m.audience <> 'FACULTY' OR ${own})`);
    }
    if (query.saved) {
      conditions.push(
        Prisma.sql`EXISTS (SELECT 1 FROM event_saves s WHERE s.event_id = m.id AND s.user_id = ${viewer!.id}::uuid)`,
      );
    }
    if (query.interested) {
      conditions.push(
        Prisma.sql`EXISTS (SELECT 1 FROM event_interests i WHERE i.event_id = m.id AND i.user_id = ${viewer!.id}::uuid)`,
      );
    }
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

    // `m` exposes `status` as `publication_status`, so the shared rule applies as is.
    const rows = await this.prisma.$queryRaw<ListingRow[]>`
      SELECT d.id AS "dateId", m.id AS "eventId",
        d.starts_at AS "startsAt", d.ends_at AS "endsAt",
        m.title, m.category::text AS category, m.modality::text AS modality,
        m.place, m.interest_count AS "interestCount", m.is_free AS "isFree",
        f.id AS "facultyId", f.name AS "facultyName", f.short_name AS "facultyShortName",
        cover.path AS cover, ${own} AS own
      FROM event_dates d
      JOIN (
        SELECT e.*, e.status AS publication_status
        FROM events e
        WHERE e.deleted_at IS NULL
      ) m ON m.id = d.event_id
      JOIN faculties f ON f.id = m.faculty_id
      LEFT JOIN event_images cover ON cover.event_id = m.id AND cover.position = 0
      WHERE ${Prisma.join(conditions, ' AND ')}
      ORDER BY own DESC, d.starts_at, d.id
      LIMIT ${EVENT_LISTING_PAGE_SIZE + 1}
    `;

    const page = rows.slice(0, EVENT_LISTING_PAGE_SIZE);
    const last = page.at(-1);
    return {
      items: page.map((row) => ({
        eventId: row.eventId,
        dateId: row.dateId,
        startsAt: row.startsAt,
        endsAt: row.endsAt,
        title: row.title,
        category: row.category,
        faculty: {
          id: row.facultyId,
          name: row.facultyName,
          shortName: row.facultyShortName,
        },
        cover: row.cover,
        modality: row.modality,
        place: row.modality === 'VIRTUAL' ? null : row.place,
        interestCount: row.interestCount,
        isFree: row.isFree,
        nearby: facultyFirst && !row.own,
      })),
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
   * The facultades of the viewer's carreras; without carreras, the UNJu facultad
   * chosen on the device, if any.
   */
  private async viewerFaculties(
    userId: string | undefined,
    shortName?: string,
  ) {
    if (userId) {
      const plans = await this.prisma.userStudyPlan.findMany({
        where: { userId },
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
