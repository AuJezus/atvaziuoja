import Link from "next/link";
import { inArray, sql } from "drizzle-orm";
import { Bot, Inbox, LogOut, Users, type LucideIcon } from "lucide-react";
import { db } from "@/db";
import { pros, requests } from "@/db/schema";
import { adminLogoutAction } from "@/lib/actions";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

type TabId = "requests" | "pros" | "connect";

/**
 * The frame around every admin screen, laid out like the fixer dashboard:
 * a left rail on desktop and a bottom tab bar on phones, with live counts of
 * what is waiting.
 */
export async function AdminShell({
  active,
  children,
}: {
  active: TabId;
  children: React.ReactNode;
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

  const tabs: {
    id: TabId;
    href: string;
    label: string;
    icon: LucideIcon;
    count: number;
  }[] = [
    {
      id: "requests",
      href: "/admin",
      label: "Requests",
      icon: Inbox,
      count: open.count,
    },
    {
      id: "pros",
      href: "/admin/pros",
      label: "Fixers",
      icon: Users,
      count: newPros.count,
    },
    {
      id: "connect",
      href: "/admin/connect",
      label: "Claude",
      icon: Bot,
      count: 0,
    },
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-[var(--pro-line)] px-4 py-6 md:flex">
        <Link href="/admin" className="pro-link rounded-lg px-2">
          <Logo onDark />
          <span className="pro-eyebrow mt-2 block">Admin</span>
        </Link>
        <nav aria-label="Admin menu" className="flex flex-col gap-1">
          {tabs.map(({ id, href, label, icon: Icon, count }) => (
            <Link
              key={id}
              href={href}
              aria-current={active === id ? "page" : undefined}
              className={cn(
                "pro-link flex min-h-12 items-center gap-3 rounded-2xl px-4 text-[15px] font-semibold transition-colors",
                active === id
                  ? "bg-[var(--pro-lime)] text-[var(--pro-lime-ink)]"
                  : "text-[var(--pro-muted)] hover:bg-[var(--pro-raised)] hover:text-[var(--pro-text)]",
              )}
            >
              <Icon aria-hidden className="size-5" />
              {label}
              {count > 0 && (
                <span
                  className={cn(
                    "ml-auto inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold",
                    active === id
                      ? "bg-[var(--pro-lime-ink)] text-[var(--pro-lime)]"
                      : "bg-[var(--pro-lime)] text-[var(--pro-lime-ink)]",
                  )}
                >
                  {count}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-[var(--pro-line)] pt-4">
          <form action={adminLogoutAction}>
            <button
              type="submit"
              className="pro-link flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-sm font-semibold text-[var(--pro-muted)] hover:text-[var(--pro-text)]"
            >
              <LogOut aria-hidden className="size-4" />
              Log out
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:px-10 md:pt-10 md:pb-12">
        <div className="mx-auto w-full max-w-3xl">{children}</div>
      </main>

      <nav
        aria-label="Admin menu"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[var(--pro-line)] bg-[var(--pro-card)]/95 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
      >
        {tabs.map(({ id, href, label, icon: Icon, count }) => (
          <Link
            key={id}
            href={href}
            aria-current={active === id ? "page" : undefined}
            className={cn(
              "pro-link flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold",
              active === id
                ? "text-[var(--pro-lime)]"
                : "text-[var(--pro-muted)]",
            )}
          >
            <span className="relative">
              <Icon
                aria-hidden
                className="size-[22px]"
                strokeWidth={active === id ? 2.4 : 2}
              />
              {count > 0 && (
                <span className="absolute -top-1.5 left-3.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--pro-lime)] px-1 text-[10px] leading-[18px] font-bold text-[var(--pro-lime-ink)]">
                  {count}
                </span>
              )}
            </span>
            {label}
          </Link>
        ))}
        <form action={adminLogoutAction} className="flex">
          <button
            type="submit"
            className="pro-link flex min-h-12 w-full flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold text-[var(--pro-muted)]"
          >
            <LogOut aria-hidden className="size-[22px]" />
            Log out
          </button>
        </form>
      </nav>
    </div>
  );
}

export function AdminHeader({
  title,
  subtitle,
  action,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 pb-4">
      <div className="min-w-0">
        <h1 className="font-heading text-[28px] leading-tight font-bold tracking-[-0.02em] md:text-4xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-[var(--pro-muted)] md:text-base">
            {subtitle}
          </p>
        )}
      </div>
      {action}
    </header>
  );
}

export function AdminBackLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="pro-link -ml-1 mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-sm font-semibold text-[var(--pro-muted)] hover:text-[var(--pro-text)]"
    >
      ← {label}
    </Link>
  );
}
