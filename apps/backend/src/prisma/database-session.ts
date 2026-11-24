import type { ClientConfig } from 'pg';

/**
 * The connection settings of every database session: the given database, in UTC.
 * The pg adapter sends a Date as its UTC wall clock without a zone, and Postgres
 * reads that in the session zone, so only a UTC session stores `timestamptz`
 * columns as the right instant and keeps `timestamp` columns comparable with
 * `now()`. Valid for a `Pool` and a `Client`.
 */
export function databaseSession(
  connectionString: string | undefined,
): ClientConfig {
  return { connectionString, options: '-c TimeZone=UTC' };
}
