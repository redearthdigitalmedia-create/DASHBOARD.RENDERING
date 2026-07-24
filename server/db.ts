import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

// APP_DATABASE_URL is the primary connection (user-owned Neon database).
// Replit injects its own DATABASE_URL for the built-in DB, so we use a
// distinct name to avoid it being overridden.
function getConnectionString(): string {
  if (process.env.APP_DATABASE_URL) {
    return process.env.APP_DATABASE_URL;
  }
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  const { PGHOST, PGUSER, PGPASSWORD, PGDATABASE, PGPORT } = process.env;
  if (PGHOST && PGUSER && PGPASSWORD && PGDATABASE) {
    const port = PGPORT || '5432';
    const encoded = encodeURIComponent(PGPASSWORD);
    return `postgresql://${PGUSER}:${encoded}@${PGHOST}:${port}/${PGDATABASE}?sslmode=require`;
  }
  throw new Error("No database credentials found. Set DATABASE_URL or PGHOST/PGUSER/PGPASSWORD/PGDATABASE.");
}

export const pool = new Pool({
  connectionString: getConnectionString(),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

export const db = drizzle({ client: pool, schema });
