import Link from "next/link";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { adminLogoutAction } from "@/lib/actions";
import { getCategory, statusLabels } from "@/config/catalog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/brand/logo";

export const metadata = {
  title: "Admin | Atvažiuoja",
};

export default async function AdminPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  const rows = await db
    .select()
    .from(requests)
    .orderBy(desc(requests.createdAt));

  return (
    <div className="mx-auto min-h-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Logo variant="mark" />
          <div>
            <h1 className="font-heading text-xl font-semibold">Užklausos</h1>
            <p className="text-sm text-[var(--ink-muted)]">
              {rows.length} iš viso
            </p>
          </div>
        </div>
        <form action={adminLogoutAction}>
          <Button type="submit" variant="outline" size="sm">
            Atsijungti
          </Button>
        </form>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--line)] p-10 text-center text-[var(--ink-muted)]">
          Dar nėra užklausų.
        </div>
      ) : (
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
      )}
    </div>
  );
}
