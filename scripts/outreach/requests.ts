import { createClient } from "@libsql/client";
import type { Store } from "./store";
import type { RequestInfo } from "./types";

const dbUrl = () => (process.env.OUTREACH_DATABASE_URL || process.env.DATABASE_URL)?.trim();

function openDb(url: string) {
  return createClient({
    url,
    authToken: process.env.OUTREACH_DATABASE_URL
      ? process.env.OUTREACH_DATABASE_AUTH_TOKEN
      : process.env.DATABASE_AUTH_TOKEN,
  });
}

/**
 * Emails of fixers who have signed up on the site. The site itself emails
 * them matching jobs, so the agent must not offer them the same job again.
 * Only the email column is read. No database set: nobody is signed up.
 */
export async function fetchSignedUpEmails(): Promise<Set<string>> {
  const url = dbUrl();
  if (!url) return new Set();
  const db = openDb(url);
  try {
    const res = await db.execute("SELECT email FROM pros WHERE email IS NOT NULL AND status != 'rejected'");
    return new Set(res.rows.map((row) => String(row.email).trim().toLowerCase()).filter(Boolean));
  } finally {
    db.close();
  }
}

/**
 * New customer requests from the site's database, oldest first. Only the
 * columns a fixer needs are read: the customer's name, phone and email
 * never leave the database.
 */
export async function fetchNewRequests(store: Store): Promise<RequestInfo[]> {
  // Its own pair of settings, so the agent can read the live database while
  // local site development keeps using the local one. A read-only token is enough.
  const url = dbUrl();
  if (!url) throw new Error("OUTREACH_WATCH_REQUESTS needs OUTREACH_DATABASE_URL (or DATABASE_URL) in .env");
  const db = openDb(url);
  try {
    if (store.state.lastRequestAt === null) {
      // First run: start from now, older requests are not offered again.
      store.state.lastRequestAt = Date.now();
      store.save();
      return [];
    }
    const res = await db.execute({
      sql: `SELECT public_code, category, problems, description, ai_summary_lt, urgency,
                   address, city, preferred_date, preferred_time_window, time_from, time_to,
                   ai_price_from, ai_price_to, estimated_price_from, estimated_price_to, created_at
            FROM requests WHERE status IN ('new', 'reviewing') AND created_at > ? ORDER BY created_at ASC LIMIT 10`,
      args: [store.state.lastRequestAt],
    });
    return res.rows.map((row) => {
      const s = (k: string) => (row[k] == null ? "" : String(row[k]));
      const n = (k: string) => (typeof row[k] === "number" ? (row[k] as number) : null);
      let problems: string[] = [];
      try {
        problems = JSON.parse(s("problems") || "[]") as string[];
      } catch {}
      const window = [s("preferred_time_window"), [s("time_from"), s("time_to")].filter(Boolean).join("-")]
        .filter(Boolean)
        .join(" ");
      store.state.lastRequestAt = Math.max(store.state.lastRequestAt ?? 0, Number(row.created_at));
      return {
        code: s("public_code"),
        category: s("category"),
        problems,
        description: [s("ai_summary_lt"), s("description")].filter(Boolean).join(" | ").slice(0, 1500),
        urgency: s("urgency"),
        address: [s("address"), s("city")].filter(Boolean).join(", "),
        preferredDate: s("preferred_date"),
        timeWindow: window,
        priceFrom: n("ai_price_from") ?? n("estimated_price_from"),
        priceTo: n("ai_price_to") ?? n("estimated_price_to"),
      };
    });
  } finally {
    db.close();
  }
}

/** A job the owner typed in by hand: the dispatcher reads everything from the text. */
export function manualRequest(text: string, id: string): RequestInfo {
  return {
    code: `manual-${id}`,
    category: "",
    problems: [],
    description: text.slice(0, 1500),
    urgency: "",
    address: "",
    preferredDate: "",
    timeWindow: "",
    priceFrom: null,
    priceTo: null,
  };
}
