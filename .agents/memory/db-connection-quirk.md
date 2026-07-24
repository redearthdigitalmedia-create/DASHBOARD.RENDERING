---
name: Database connection quirk on Replit
description: Why this app uses APP_DATABASE_URL instead of DATABASE_URL, and how to run schema pushes safely
---

# Rule
Never rely on `DATABASE_URL` inside this Replit workspace. The app's real database is a user-owned Neon project whose connection string lives in the `APP_DATABASE_URL` secret. `server/db.ts` prefers `APP_DATABASE_URL`.

**Why:** This Repl has a broken Replit built-in database attached (host `ep-icy-fog-...`, credentials permanently invalid, `createDatabase()` returns stale creds). Replit force-injects `DATABASE_URL` and `PG*` env vars for that dead DB into every process, silently overriding any user secret saved under the same name. Setting a `DATABASE_URL` secret has no effect — the injected value wins. Discovered July 2026 during credential-loss recovery.

**How to apply:**
- Schema pushes: `drizzle.config.ts` (forbidden to edit) reads `DATABASE_URL`, so always run `DATABASE_URL="$APP_DATABASE_URL" npm run db:push` — a plain `npm run db:push` targets the dead DB.
- One-off scripts using `server/db.ts` work as-is (they pick up `APP_DATABASE_URL`).
- The Render deployment sets its own `DATABASE_URL` env var, which works there as a fallback in `server/db.ts` — no code change needed for Render.
- `drizzle-kit push` fails on this project with `column "id" is in a primary key` (42P16, dropconstraint_internal) whenever it tries to alter tables — e.g. for enum value changes. Apply enum changes manually instead: reassign rows off the old value, then `ALTER TYPE ... RENAME` → `CREATE TYPE` with new values → `ALTER TABLE ... ALTER COLUMN ... TYPE ... USING col::text::newtype` → `DROP TYPE` old (via `npx tsx -e` script using `server/db.ts`; wrap in async main(), no top-level await).

# Related history
- Old prod Neon DB (`ep-fancy-salad`) password was rotated (likely leaked-credential auto-rotation after the string was committed to GitHub). Lesson: never commit connection strings; `.env*` is now gitignored.
- Data Oct 2025–May 2026 was lost; current data re-imported from a Sept 2025 Excel backup (rows have null clientEmail — Service Agreement emails fail for them until backfilled).
