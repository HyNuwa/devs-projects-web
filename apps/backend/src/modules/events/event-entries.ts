import { Prisma } from '../../generated/prisma';
import { tagFilterKey } from '../../common/tags/publication-tags';
import type { PrismaService } from '../../prisma/prisma.service';
import { publicVisibilitySql } from '../moderation/visibility';
import type { EventFiltersQueryDto } from './dto/list-events-query.dto';
import {
  EVENT_TIME_ZONE,
  HORARIO_HOURS,
  type Horario,
  OPEN_FECHA_GRACE_MS,
  thisWeekRange,
  weekendRange,
} from './event-rules';

/**
 * The entries of eventos' fechas that the listing, the Destacado and the month
 * calendar answer (openspec events/discovery): one SQL shape, one visibility
 * rule and one set of filters for all three.
 */

export type EntryRow = {
  dateId: string;
  eventId: string;
  startsAt: Date;
  endsAt: Date | null;
  title: string;
  tags: { key: string; label: string }[];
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
  organizationId: string | null;
  organizationName: string | null;
};

// The pg adapter sends a Date as its UTC wall clock and the session runs in
// UTC (see `utcPool` in `prisma/database-session.ts`), so the cast gives the instant itself.
export const instantSql = (instant: Date) =>
  Prisma.sql`${instant}::timestamptz`;

/** `isUpcomingFecha` for the fecha aliased `alias`. */
export function upcomingSql(now: Date, alias = 'd') {
  const d = Prisma.raw(alias);
  const graceStart = new Date(now.getTime() - OPEN_FECHA_GRACE_MS);
  return Prisma.sql`(${d}.ends_at > ${instantSql(now)} OR (${d}.ends_at IS NULL AND ${d}.starts_at > ${instantSql(graceStart)}))`;
}

/** The fecha `d` is the evento's next upcoming one: no upcoming fecha starts before it. */
export function nextUpcomingSql(now: Date) {
  return Prisma.sql`NOT EXISTS (
    SELECT 1 FROM event_dates earlier
    WHERE earlier.event_id = d.event_id AND ${upcomingSql(now, 'earlier')}
      AND (earlier.starts_at, earlier.id) < (d.starts_at, d.id)
  )`;
}

/**
 * Every Unicode combining mark (`\p{M}`, which PostgreSQL regexes lack) as a
 * bracket expression of code point ranges.
 */
const COMBINING_MARKS = (() => {
  const mark = /\p{M}/u;
  const ranges: [number, number][] = [];
  for (let code = 0; code <= 0x10ffff; code += 1) {
    if (!mark.test(String.fromCodePoint(code))) continue;
    const last = ranges[ranges.length - 1];
    if (last && last[1] === code - 1) last[1] = code;
    else ranges.push([code, code]);
  }
  const char = String.fromCodePoint;
  return `[${ranges.map(([from, to]) => `${char(from)}-${char(to)}`).join('')}]`;
})();

/**
 * `normalizeEventTitle` in SQL for a column without a stored key: decomposed,
 * combining marks dropped, lowercased, spaces trimmed and collapsed.
 */
export function searchKeySql(column: Prisma.Sql) {
  return Prisma.sql`btrim(lower(regexp_replace(regexp_replace(normalize(${column}, NFD), ${COMBINING_MARKS}::text, '', 'g'), ${'\\s+'}::text, ' ', 'g')), ' ')`;
}

/** Whether the fecha's evento belongs to one of the viewer's facultades. */
export const ownFacultySql = (faculties: string[]) =>
  Prisma.sql`(m.faculty_id = ANY(${faculties}::uuid[]))`;

export function eventTagMatches(condition: Prisma.Sql) {
  return Prisma.sql`(m.status = 'PUBLISHED' AND EXISTS (
    SELECT 1 FROM publication_tags t WHERE t.event_id = m.id AND ${condition}
  ))`;
}

const HORARIOS: Record<NonNullable<EventFiltersQueryDto['time']>, Horario> = {
  morning: 'MORNING',
  afternoon: 'AFTERNOON',
  night: 'NIGHT',
};

/**
 * The visibility rule plus every «Listing filters» condition of `query`. The
 * caller has already refused `saved` and `interested` without a viewer.
 */
export function filterConditions(
  query: EventFiltersQueryDto,
  { viewerId, own, now }: { viewerId?: string; own: Prisma.Sql; now: Date },
): Prisma.Sql[] {
  const conditions = [publicVisibilitySql(now)];
  const tag = tagFilterKey(query.tag);
  if (tag) conditions.push(eventTagMatches(Prisma.sql`t.key = ${tag}`));
  if (query.when) {
    const range =
      query.when === 'week' ? thisWeekRange(now) : weekendRange(now);
    conditions.push(
      Prisma.sql`d.starts_at >= ${instantSql(range.from)} AND d.starts_at < ${instantSql(range.to)}`,
    );
  }
  if (query.time) {
    const { from, to } = HORARIO_HOURS[HORARIOS[query.time]];
    // The Jujuy clock of the instant.
    const hour = Prisma.sql`EXTRACT(HOUR FROM d.starts_at AT TIME ZONE ${EVENT_TIME_ZONE})`;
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
      Prisma.sql`EXISTS (SELECT 1 FROM event_saves s WHERE s.event_id = m.id AND s.user_id = ${viewerId}::uuid)`,
    );
  }
  if (query.interested) {
    conditions.push(
      Prisma.sql`EXISTS (SELECT 1 FROM event_interests i WHERE i.event_id = m.id AND i.user_id = ${viewerId}::uuid)`,
    );
  }
  if (query.followed) {
    conditions.push(
      Prisma.sql`EXISTS (SELECT 1 FROM organization_follows follow WHERE follow.organization_id = org.id AND follow.user_id = ${viewerId}::uuid)`,
    );
  }
  return conditions;
}

/** The entry rows of the fechas of undeleted eventos that meet `where`, in `orderBy`. */
export function selectEntries(
  prisma: PrismaService,
  {
    own,
    where,
    orderBy,
    limit,
  }: {
    own: Prisma.Sql;
    where: Prisma.Sql[];
    orderBy: Prisma.Sql;
    limit?: number;
  },
) {
  // `m` exposes `status` as `publication_status`, so the shared rule applies as is.
  return prisma.$queryRaw<EntryRow[]>`
    SELECT d.id AS "dateId", m.id AS "eventId",
      d.starts_at AS "startsAt", d.ends_at AS "endsAt",
      m.title, m.category::text AS category, m.modality::text AS modality,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object('key', t.key, 'label', t.label) ORDER BY t.position)
        FROM publication_tags t WHERE t.event_id = m.id AND m.status = 'PUBLISHED'
      ), '[]'::jsonb) AS tags,
      m.place, m.interest_count AS "interestCount", m.is_free AS "isFree",
      f.id AS "facultyId", f.name AS "facultyName", f.short_name AS "facultyShortName",
      cover.path AS cover, ${own} AS own,
      org.id AS "organizationId", org.name AS "organizationName"
    FROM event_dates d
    JOIN (
      SELECT e.*, e.status AS publication_status
      FROM events e
      WHERE e.deleted_at IS NULL
    ) m ON m.id = d.event_id
    JOIN faculties f ON f.id = m.faculty_id
    LEFT JOIN organizations org ON org.id = m.organization_id AND org.status = 'VERIFIED'
    LEFT JOIN event_images cover ON cover.event_id = m.id AND cover.position = 0
    WHERE ${Prisma.join(where, ' AND ')}
    ORDER BY ${orderBy}
    ${limit === undefined ? Prisma.empty : Prisma.sql`LIMIT ${limit}`}
  `;
}

/** «Facultad cercana» only when the viewer has a facultad and it is not this one. */
export function toEntry(row: EntryRow, facultyFirst: boolean) {
  return {
    eventId: row.eventId,
    dateId: row.dateId,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    title: row.title,
    ...(row.tags.length ? { tags: row.tags } : {}),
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
    ...(row.organizationId && row.organizationName
      ? { backing: { id: row.organizationId, name: row.organizationName } }
      : {}),
  };
}
