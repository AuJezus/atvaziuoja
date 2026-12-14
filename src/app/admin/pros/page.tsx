import Link from "next/link";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { pros } from "@/db/schema";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { proAreaLabel, proTradeLabel } from "@/config/pro-options";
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

  const rows = await db.select().from(pros).orderBy(desc(pros.createdAt));

  return (
    <AdminShell active="pros">
      <AdminHeader
        title="Fixers"
        subtitle={`${rows.length} signed up on /meistrams`}
      />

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
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminShell>
  );
}
