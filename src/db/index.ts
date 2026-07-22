import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

function resolveDatabaseUrl() {
  const configured = process.env.DATABASE_URL?.trim();
  if (configured) return configured;

  // Local default: SQLite file (no Docker needed)
  const dataDir = path.join(/*turbopackIgnore: true*/ process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  return `file:${path.join(dataDir, "atvaziuoja.db")}`;
}

const url = resolveDatabaseUrl();

if (url.startsWith("file:")) {
  const filePath = url.replace(/^file:/, "");
  const dir = path.dirname(path.resolve(filePath));
  fs.mkdirSync(dir, { recursive: true });
}

const client = createClient({
  url,
  authToken: process.env.DATABASE_AUTH_TOKEN,
});

export const db = drizzle(client, { schema });
