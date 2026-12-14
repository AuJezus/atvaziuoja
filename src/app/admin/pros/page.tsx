import Link from "next/link";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { pros } from "@/db/schema";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  isWaitlistOnly,
  proAreaLabel,
  proTradeLabel,
} from "@/config/pro-options";
import { getWaitlist } from "@/lib/admin-service";
import { proStatusLabels } from "@/lib/pro-status";
import { AdminHeader, AdminShell } from "@/components/admin/admin-nav";
import { cn } from "@/lib/utils";

// Always read the session cookie and the table at request time; without this
// a build with no ADMIN_PASSWORD prerenders the login redirect.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Fixers",
};

export default async function AdminProsPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  const [rows, waitlist] = await Promise.all([
    db.select().from(pros).orderBy(desc(pros.createdAt)),
    getWaitlist(),
  ]);

  return (
    <AdminShell active="pros">
      <AdminHeader
        title="Fixers"
        subtitle={`${rows.length} signed up on /meistrams`}
      />

      <section aria-labelledby="waitlist-heading" className="pro-card mb-4">
        <h2 id="waitlist-heading" className="font-bold">
          Waiting outside Vilnius
        </h2>
        <p className="text-sm text-[var(--pro-muted)]">
          Customers who left an email because we do not work at their address
          yet, and fixers who signed up for another city.
        </p>
        <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-3">
          {waitlist.cities.map((entry) => (
            <div key={entry.city}>
              <dt className="text-sm font-bold">{entry.city}</dt>
              <dd className="text-sm text-[var(--pro-muted)]">
                {entry.customers} customers · {entry.fixers} fixers
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {rows.length === 0 ? (
        <div className="pro-card border-dashed py-8 text-[var(--pro-muted)]">
          No fixers yet. Share the /meistrams page to get sign-ups.
        </div>
      ) : (
        <ul className="pro-rise space-y-3">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/admin/pros/${row.id}`}
                className={cn(
                  "pro-link pro-card block transition-colors hover:border-[var(--pro-muted)]",
                  (row.status === "rejected" || row.status === "paused") &&
                    "opacity-70",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold">
                      {row.name} · {row.phone}
                    </div>
                    <div className="mt-1 text-sm text-[var(--pro-muted)]">
                      {row.trades.map(proTradeLabel).join(", ")}
                    </div>
                    <div className="mt-0.5 text-sm text-[var(--pro-muted)]">
                      {row.areas.map(proAreaLabel).join(", ")}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isWaitlistOnly(row.areas) && (
                      <span className="pro-pill pro-pill-muted">
                        Waitlist city
                      </span>
                    )}
                    <span
                      className={cn(
                        "pro-pill",
                        row.status === "new" && "pro-pill-lime",
                        row.status === "active" && "pro-pill-violet",
                        row.status === "paused" && "pro-pill-muted",
                        row.status === "rejected" && "pro-pill-danger",
                      )}
                    >
                      {proStatusLabels[row.status]}
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminShell>
  );
}
