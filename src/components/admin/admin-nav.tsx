import Link from "next/link";
import { inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { pros, requests } from "@/db/schema";
import { adminLogoutAction } from "@/lib/actions";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

/** One bar on every admin screen, with live counts of what is waiting. */
export async function AdminNav({
  active,
}: {
  active: "requests" | "pros" | "connect";
}) {
  const [[open], [newPros]] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(requests)
      .where(inArray(requests.status, ["new", "reviewing", "confirmed"])),
    db
      .select({ count: sql<number>`count(*)` })
      .from(pros)
      .where(inArray(pros.status, ["new"])),
  ]);

  const tabs = [
    { id: "requests", href: "/admin", label: "Requests", count: open.count },
    { id: "pros", href: "/admin/pros", label: "Fixers", count: newPros.count },
    { id: "connect", href: "/admin/connect", label: "Claude", count: 0 },
  ] as const;

  return (
    <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--background)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-1 px-3 py-2 sm:gap-2 sm:px-6">
        <Link href="/admin" aria-label="Admin home" className="mr-1 shrink-0">
          <Logo variant="mark" />
        </Link>
        <nav className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto sm:gap-1">
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={active === tab.id ? "page" : undefined}
              className={cn(
                "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition sm:px-4",
                active === tab.id
                  ? "bg-[var(--pine-soft)] text-[var(--pine)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]",
              )}
            >
              {tab.label}
              {tab.count > 0 && (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--pine)] px-1.5 text-xs font-semibold text-white">
                  {tab.count}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <form action={adminLogoutAction}>
          <button
            type="submit"
            className="inline-flex h-11 shrink-0 items-center rounded-full px-2 text-sm whitespace-nowrap text-[var(--ink-muted)] hover:text-[var(--ink)] sm:px-3"
          >
            Log out
          </button>
        </form>
      </div>
    </header>
  );
}
