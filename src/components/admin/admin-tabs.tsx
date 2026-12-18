"use client";

import { usePathname } from "next/navigation";
import { Bot, Euro, Inbox, Users, type LucideIcon } from "lucide-react";
import { ProLink as Link } from "@/components/pro/link";
import { cn } from "@/lib/utils";

type TabId = "requests" | "pros" | "prices" | "connect";

const tabs: { id: TabId; href: string; label: string; icon: LucideIcon }[] = [
  { id: "requests", href: "/admin", label: "Requests", icon: Inbox },
  { id: "pros", href: "/admin/pros", label: "Fixers", icon: Users },
  { id: "prices", href: "/admin/prices", label: "Prices", icon: Euro },
  { id: "connect", href: "/admin/connect", label: "Claude", icon: Bot },
];

function activeTab(pathname: string): TabId {
  if (pathname.startsWith("/admin/pros")) return "pros";
  if (pathname.startsWith("/admin/prices")) return "prices";
  if (pathname.startsWith("/admin/connect")) return "connect";
  return "requests";
}

/** The admin tabs; the lit one follows the address, so it moves on press. */
export function AdminTabs({
  variant,
  counts,
}: {
  variant: "side" | "bottom";
  counts: Record<TabId, number>;
}) {
  const active = activeTab(usePathname());

  if (variant === "side") {
    return (
      <nav aria-label="Admin menu" className="flex flex-col gap-1">
        {tabs.map(({ id, href, label, icon: Icon }) => (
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
            {counts[id] > 0 && (
              <span
                className={cn(
                  "ml-auto inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold",
                  active === id
                    ? "bg-[var(--pro-lime-ink)] text-[var(--pro-lime)]"
                    : "bg-[var(--pro-lime)] text-[var(--pro-lime-ink)]",
                )}
              >
                {counts[id]}
              </span>
            )}
          </Link>
        ))}
      </nav>
    );
  }

  return tabs.map(({ id, href, label, icon: Icon }) => (
    <Link
      key={id}
      href={href}
      aria-current={active === id ? "page" : undefined}
      className={cn(
        "pro-link flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold",
        active === id ? "text-[var(--pro-lime)]" : "text-[var(--pro-muted)]",
      )}
    >
      <span className="relative">
        <Icon
          aria-hidden
          className="size-[22px]"
          strokeWidth={active === id ? 2.4 : 2}
        />
        {counts[id] > 0 && (
          <span className="absolute -top-1.5 left-3.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--pro-lime)] px-1 text-[10px] leading-[18px] font-bold text-[var(--pro-lime-ink)]">
            {counts[id]}
          </span>
        )}
      </span>
      {label}
    </Link>
  ));
}
