import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { env } from '../config.js';
import * as schema from './schema.js';

export const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 10 });

pool.on('error', (err) => {
  console.error('Unexpected Postgres pool error', err);
});

export const db = drizzle({ client: pool, schema });

// Drizzle wraps driver errors in DrizzleQueryError; the pg error (with .code) is on .cause.
export function pgErrorCode(err) {
  return err?.code ?? err?.cause?.code;
}

export function isUniqueViolation(err, constraint) {
  if (pgErrorCode(err) !== '23505') return false;
  if (!constraint) return true;
  return (err.constraint ?? err.cause?.constraint) === constraint;
}
