import { Logger } from '@nestjs/common';
import { Pool, type Client } from 'pg';

/**
 * Every database session runs in UTC. The pg adapter sends a Date as its UTC
 * wall clock without a zone, and Postgres reads that in the session zone, so
 * only a UTC session stores `timestamptz` columns as the right instant and keeps
 * `timestamp` columns comparable with `now()`. The zone is set with a query
 * right after connecting, not with the `options` startup parameter: an
 * `options` in the connection string would override it, and poolers such as
 * PgBouncer reject it.
 */
const SET_UTC = "SET TIME ZONE 'UTC'";

const logger = new Logger('DatabaseSession');

/** A pool whose every connection runs in UTC, whatever the URL says. */
export function utcPool(connectionString: string | undefined): Pool {
  return new Pool({
    connectionString,
    // pg-pool awaits this before handing a new connection to anyone, so no
    // query runs on it before the session is in UTC. If it fails, pg-pool closes
    // the connection and the checkout fails with this error.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- @types/pg types it as void, but pg-pool awaits it
    onConnect: async (client) => {
      try {
        await client.query(SET_UTC);
      } catch (error) {
        logger.error(
          `Could not put a new database session in UTC, closing it: ${(error as Error).message}`,
        );
        throw error;
      }
    },
  });
}

/** Connects `client` and puts its session in UTC, whatever the URL says. */
export async function connectUtc(client: Client): Promise<Client> {
  await client.connect();
  await client.query(SET_UTC);
  return client;
}
