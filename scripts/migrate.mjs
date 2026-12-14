// Build-time database migration, used by `pnpm build`.
//
// Why not plain `drizzle-kit migrate`:
//
// 1. Preview builds share the production database. A pull request's preview
//    used to apply its migrations to production before the PR was merged.
//    Previews now skip migrations entirely.
//
// 2. drizzle only applies migrations newer than the newest one it has
//    recorded. A migration that reaches a database after a newer one was
//    applied is skipped without any error. That happened on 2026-12-14:
//    a preview applied two later migrations, so `0002_admin_ai` was skipped
//    in production and the site failed on the missing `ai_triage` column.
//    `repairDrift` fixes that state, and `assertAllApplied` turns any future
//    silent skip into a failed build, which leaves the old deployment live.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

const MIGRATIONS_TABLE = "__drizzle_migrations";

function journal() {
  return JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")).entries;
}

function openDb() {
  const url = process.env.DATABASE_URL?.trim() || "file:./data/atvaziuoja.db";
  if (url.startsWith("file:") && !existsSync(url.slice("file:".length))) {
    return null; // Fresh local database: nothing to repair.
  }
  return createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
}

async function tableExists(db, name) {
  const res = await db.execute({
    sql: "select 1 from sqlite_master where type = 'table' and name = ?",
    args: [name],
  });
  return res.rows.length > 0;
}

async function columnsOf(db, table) {
  const res = await db.execute(`pragma table_info(\`${table}\`)`);
  return new Set(res.rows.map((row) => String(row.name)));
}

async function appliedStamps(db) {
  const res = await db.execute(
    `select created_at from \`${MIGRATIONS_TABLE}\``,
  );
  return new Set(res.rows.map((row) => Number(row.created_at)));
}

/**
 * One-off repair for the 2026-12-14 drift. Safe to run on every build: each
 * step checks the database first and does nothing once it is consistent.
 */
async function repairDrift(db) {
  if (
    !(await tableExists(db, "requests")) ||
    !(await tableExists(db, MIGRATIONS_TABLE))
  ) {
    return;
  }

  const entries = journal();
  const stamps = await appliedStamps(db);
  const newest = Math.max(0, ...stamps);
  let columns = await columnsOf(db, "requests");

  // (a) 0002_admin_ai was skipped: drizzle considers it old, so it will never
  // run. Add whichever of its columns are missing and record it as applied.
  const adminAi = entries.find((entry) => entry.tag === "0002_admin_ai");
  if (adminAi && newest > adminAi.when && !stamps.has(adminAi.when)) {
    const wanted = [
      ["locale", "text DEFAULT 'lt' NOT NULL"],
      ["ai_triage", "text"],
      ["reply_draft", "text"],
      ["reply_sent_at", "integer"],
    ];
    for (const [name, type] of wanted) {
      if (columns.has(name)) continue;
      await db.execute(`alter table \`requests\` add \`${name}\` ${type}`);
      console.log(`[migrate] repair: added requests.${name}`);
    }
    const hash = createHash("sha256")
      .update(readFileSync(`drizzle/${adminAi.tag}.sql`))
      .digest("hex");
    await db.execute({
      sql: `insert into \`${MIGRATIONS_TABLE}\` (hash, created_at) values (?, ?)`,
      args: [hash, adminAi.when],
    });
    console.log("[migrate] repair: recorded 0002_admin_ai as applied");
    columns = await columnsOf(db, "requests");
  }

  // (b) The same preview left the request-source columns behind, from a
  // migration file that no longer exists. Drop them so 0004_request_source
  // can add them the normal way. Nothing ever wrote to these columns.
  const source = entries.find((entry) => entry.tag === "0004_request_source");
  if (source && !stamps.has(source.when)) {
    const stray = [
      "source",
      "source_medium",
      "source_campaign",
      "referrer_host",
      "landing_path",
    ].filter((name) => columns.has(name));
    for (const name of stray) {
      await db.execute(`alter table \`requests\` drop column \`${name}\``);
      console.log(`[migrate] repair: dropped stray requests.${name}`);
    }
  }
}

/** Fail the build if any migration in the journal is not recorded as applied. */
async function assertAllApplied(db) {
  const stamps = await appliedStamps(db);
  const missing = journal().filter((entry) => !stamps.has(entry.when));
  if (missing.length === 0) return;
  console.error(
    `[migrate] These migrations were skipped: ${missing
      .map((entry) => entry.tag)
      .join(", ")}.\n` +
      "drizzle skips a migration that is older than the newest applied one. " +
      "Regenerate it so it is the newest (delete its files, then `pnpm db:generate`).",
  );
  process.exit(1);
}

if (process.env.VERCEL_ENV === "preview") {
  console.log("[migrate] Preview build: skipping database migrations.");
  process.exit(0);
}

const before = openDb();
if (before) {
  await repairDrift(before);
  before.close();
}

const result = spawnSync("pnpm", ["exec", "drizzle-kit", "migrate"], {
  stdio: "inherit",
});
if (result.status !== 0) process.exit(result.status ?? 1);

const after = openDb();
if (after) {
  await assertAllApplied(after);
  after.close();
}
