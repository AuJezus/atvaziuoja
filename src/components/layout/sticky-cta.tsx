"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics";

/**
 * Phone-only request bar that appears once the hero has scrolled away, so the
 * main action is always one tap from anywhere on a long page.
 */
export function StickyCta({
  label,
  query,
}: {
  label: string;
  /** Prefills the wizard, e.g. the category of the page being read. */
  query?: { category: string; problems?: string };
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 700);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-[var(--night-line)] bg-[var(--night)] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 transition-transform duration-300 lg:hidden ${
        visible ? "translate-y-0" : "translate-y-full"
      }`}
      // Off-screen links must not be reachable by keyboard or screen reader.
      inert={!visible}
    >
      <Link
        prefetch={false}
        href={query ? { pathname: "/uzklausa", query } : "/uzklausa"}
        onClick={() => track("hero_cta_clicked", { target: "sticky", ...query })}
        className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--hivis)] text-base font-bold text-[var(--night)]"
      >
        {label}
        <ArrowRight className="size-5" aria-hidden />
      </Link>
    </div>
  );
}
