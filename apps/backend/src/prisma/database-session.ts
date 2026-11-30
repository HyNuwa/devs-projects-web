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

/** A pool whose every connection runs in UTC, whatever the URL says. */
export function utcPool(connectionString: string | undefined): Pool {
  const pool = new Pool({ connectionString });
  // pg queues this before any query of the checkout that opened the connection.
  // If it fails, the connection is closed so those queries fail instead of
  // running in another zone.
  pool.on('connect', (client) => {
    client
      .query(SET_UTC)
      .catch(() => (client as unknown as Client).end())
      .catch(() => undefined);
  });
  return pool;
}

/** Connects `client` and puts its session in UTC, whatever the URL says. */
export async function connectUtc(client: Client): Promise<Client> {
  await client.connect();
  await client.query(SET_UTC);
  return client;
}
