import { and, inArray, notLike, sql } from "drizzle-orm";
import { TEST_PRO_PREFIX } from "@/lib/admin-rules";
import { LogOut } from "lucide-react";
import { db } from "@/db";
import { pros, requests } from "@/db/schema";
import { adminLogoutAction } from "@/lib/actions";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { Logo } from "@/components/brand/logo";
import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";

/**
 * The frame around every admin screen, laid out like the fixer dashboard:
 * a left rail on desktop and a bottom tab bar on phones, with live counts of
 * what is waiting. It sits in the layout, so it stays put while pages change.
 */
export async function AdminShell({ children }: { children: React.ReactNode }) {
  const [[open], [newPros]] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(requests)
      .where(inArray(requests.status, ["new", "reviewing", "confirmed"])),
    db
      .select({ count: sql<number>`count(*)` })
      .from(pros)
      .where(
        and(
          inArray(pros.status, ["new"]),
          notLike(pros.name, `${TEST_PRO_PREFIX}%`),
        ),
      ),
  ]);
  const counts = {
    requests: open.count,
    pros: newPros.count,
    prices: 0,
    connect: 0,
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-[var(--pro-line)] px-4 py-6 md:flex">
        <Link href="/admin" className="pro-link rounded-lg px-2">
          <Logo onDark />
          <span className="pro-eyebrow mt-2 block">Admin</span>
        </Link>
        <AdminTabs variant="side" counts={counts} />
        <div className="mt-auto border-t border-[var(--pro-line)] pt-4">
          <form action={adminLogoutAction}>
            <SubmitButton className="pro-link flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-sm font-semibold text-[var(--pro-muted)] hover:text-[var(--pro-text)]">
              <LogOut aria-hidden className="size-4" />
              Log out
            </SubmitButton>
          </form>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:px-10 md:pt-10 md:pb-12">
        <div className="mx-auto w-full max-w-3xl">{children}</div>
      </main>

      <nav
        aria-label="Admin menu"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[var(--pro-line)] bg-[var(--pro-card)]/95 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
      >
        <AdminTabs variant="bottom" counts={counts} />
        <form action={adminLogoutAction} className="flex">
          <SubmitButton className="pro-link flex min-h-12 w-full flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold text-[var(--pro-muted)]">
            <LogOut aria-hidden className="size-[22px]" />
            Log out
          </SubmitButton>
        </form>
      </nav>
    </div>
  );
}
