import Link from "next/link";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { adminLogoutAction } from "@/lib/actions";
import { getCategory } from "@/config/catalog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/brand/logo";
import { attributionLabel } from "@/lib/attribution";

const statusLabels: Record<string, string> = {
  new: "Received",
  reviewing: "Finding pro",
  confirmed: "Confirmed",
  done: "Done",
  cancelled: "Cancelled",
};

export const metadata = {
  title: "Requests",
};

export default async function AdminPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  const rows = await db
    .select()
    .from(requests)
    .orderBy(desc(requests.createdAt));

  // Requests and completed jobs per source, busiest first.
  const bySource = new Map<string, { total: number; done: number }>();
  for (const row of rows) {
    const key = row.source ?? "unknown";
    const entry = bySource.get(key) ?? { total: 0, done: 0 };
    entry.total += 1;
    if (row.status === "done") entry.done += 1;
    bySource.set(key, entry);
  }
  const sources = [...bySource.entries()].sort(
    (a, b) => b[1].total - a[1].total,
  );

  return (
    <div className="mx-auto min-h-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Logo variant="mark" />
          <div>
            <h1 className="font-heading text-xl font-semibold">Requests</h1>
            <p className="text-sm text-[var(--ink-muted)]">
              {rows.length} total
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/pros">Pros</Link>
          </Button>
          <form action={adminLogoutAction}>
            <Button type="submit" variant="outline" size="sm">
              Log out
            </Button>
          </form>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--line)] p-10 text-center text-[var(--ink-muted)]">
          No requests yet.
        </div>
      ) : (
        <>
          <div className="mb-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
            <h2 className="text-sm font-medium text-[var(--ink)]">
              Where requests come from
            </h2>
            <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[var(--ink-muted)]">
              {sources.map(([source, count]) => (
                <li key={source}>
                  <span className="text-[var(--ink)]">{source}</span>:{" "}
                  {count.total} requests, {count.done} done
                </li>
              ))}
            </ul>
          </div>
          <ul className="space-y-3">
            {rows.map((row) => (
              <li key={row.id}>
                <Link
                  href={`/admin/${row.id}`}
                  className="block rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 transition hover:border-[var(--pine)]/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-medium text-[var(--ink)]">
                        {row.publicCode} ·{" "}
                        {getCategory(row.category)?.label ?? row.category}
                      </div>
                      <div className="mt-1 text-sm text-[var(--ink-muted)]">
                        {row.name} · {row.phone} · {row.address}
                      </div>
                      <div className="mt-1 text-xs text-[var(--ink-muted)]">
                        From: {attributionLabel(row)}
                      </div>
                    </div>
                    <Badge
                      variant={
                        row.status === "confirmed"
                          ? "default"
                          : row.status === "cancelled"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {statusLabels[row.status] ?? row.status}
                    </Badge>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
