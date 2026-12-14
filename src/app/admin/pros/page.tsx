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
import { Badge } from "@/components/ui/badge";
import { AdminNav } from "@/components/admin/admin-nav";

// Always read the session cookie and the table at request time; without this
// a build with no ADMIN_PASSWORD prerenders the login redirect.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pros",
};

export default async function AdminProsPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  const [rows, waitlist] = await Promise.all([
    db.select().from(pros).orderBy(desc(pros.createdAt)),
    getWaitlist(),
  ]);

  return (
    <>
      <AdminNav active="pros" />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        <div className="mb-5">
          <h1 className="font-heading text-xl font-semibold">Fixers</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            {rows.length} signed up on /meistrams
          </p>
        </div>

        <section
          aria-labelledby="waitlist-heading"
          className="mb-5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
        >
          <h2 id="waitlist-heading" className="font-medium text-[var(--ink)]">
            Waiting outside Vilnius
          </h2>
          <p className="text-sm text-[var(--ink-muted)]">
            Customers who left an email because we do not work at their address
            yet, and fixers who signed up for another city.
          </p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-3">
            {waitlist.cities.map((entry) => (
              <div
                key={entry.city}
                className="rounded-xl border border-[var(--line)] px-3 py-2"
              >
                <dt className="text-sm font-medium text-[var(--ink)]">
                  {entry.city}
                </dt>
                <dd className="text-sm text-[var(--ink-muted)]">
                  {entry.customers} customers · {entry.fixers} fixers
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {rows.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--line)] p-10 text-center text-[var(--ink-muted)]">
            No pros yet. Share the /meistrams page to get sign-ups.
          </div>
        ) : (
          <ul className="space-y-3">
            {rows.map((row) => (
              <li key={row.id}>
                <Link
                  href={`/admin/pros/${row.id}`}
                  className="block rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 transition hover:border-[var(--pine)]/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-medium text-[var(--ink)]">
                        {row.name} · {row.phone}
                      </div>
                      <div className="mt-1 text-sm text-[var(--ink-muted)]">
                        {row.trades.map(proTradeLabel).join(", ")}
                      </div>
                      <div className="mt-0.5 text-sm text-[var(--ink-muted)]">
                        {row.areas.map(proAreaLabel).join(", ")}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isWaitlistOnly(row.areas) && (
                        <Badge variant="outline">Waitlist city</Badge>
                      )}
                      <Badge
                        variant={
                          row.status === "active"
                            ? "default"
                            : row.status === "rejected"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {proStatusLabels[row.status]}
                      </Badge>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
