import Link from "next/link";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { pros } from "@/db/schema";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { proAreaLabel, proTradeLabel } from "@/config/pro-options";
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

  const rows = await db.select().from(pros).orderBy(desc(pros.createdAt));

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
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
