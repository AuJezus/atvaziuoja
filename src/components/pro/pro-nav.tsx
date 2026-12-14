"use client";

import { ProLink as Link } from "@/components/pro/link";
import { usePathname } from "next/navigation";
import {
  BookOpenText,
  CalendarDays,
  Ellipsis,
  FileText,
  House,
  Settings,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon };

const main: Item[] = [
  { href: "/darbastalis", label: "Šiandien", icon: House },
  {
    href: "/darbastalis/kalendorius",
    label: "Kalendorius",
    icon: CalendarDays,
  },
  { href: "/darbastalis/darbai", label: "Darbai", icon: Wrench },
  { href: "/darbastalis/dokumentai", label: "Sąskaitos", icon: FileText },
];
const rest: Item[] = [
  { href: "/darbastalis/zurnalas", label: "Žurnalas", icon: BookOpenText },
  { href: "/darbastalis/klientai", label: "Klientai", icon: Users },
  { href: "/darbastalis/nustatymai", label: "Nustatymai", icon: Settings },
];
const more: Item = {
  href: "/darbastalis/daugiau",
  label: "Daugiau",
  icon: Ellipsis,
};

const under = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

function isActive(pathname: string, href: string) {
  if (href === "/darbastalis") return pathname === href;
  // On phones the last tab also stands for the pages listed behind it.
  if (href === more.href) {
    return [more, ...rest].some((item) => under(pathname, item.href));
  }
  return under(pathname, href);
}

/** Bottom tab bar on phones, left rail from the md breakpoint up. */
export function ProNav({ variant }: { variant: "bottom" | "side" }) {
  const pathname = usePathname();

  if (variant === "side") {
    return (
      <nav aria-label="Pagrindinis meniu" className="flex flex-col gap-1">
        {[...main, ...rest].map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "pro-link flex min-h-12 items-center gap-3 rounded-2xl px-4 text-[15px] font-semibold transition-colors",
                active
                  ? "bg-[var(--pro-lime)] text-[var(--pro-lime-ink)]"
                  : "text-[var(--pro-muted)] hover:bg-[var(--pro-raised)] hover:text-[var(--pro-text)]",
              )}
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav
      aria-label="Pagrindinis meniu"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[var(--pro-line)] bg-[var(--pro-card)]/95 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
    >
      {[...main, more].map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "pro-link flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold",
              active ? "text-[var(--pro-lime)]" : "text-[var(--pro-muted)]",
            )}
          >
            <Icon
              aria-hidden
              className="size-[22px]"
              strokeWidth={active ? 2.4 : 2}
            />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
