"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight, Menu } from "lucide-react";
import { Link } from "@/i18n/navigation";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type Item = { href: "/paslaugos" | "/kaip-veikia" | "/meistrams" | "/kontaktai"; label: string };

type Props = {
  label: string;
  items: Item[];
  cta: string;
  /** Language switcher, rendered by the server header. */
  children: ReactNode;
};

/** Phone navigation: the header links live in a sheet instead of being hidden. */
export function MobileMenu({ label, items, cta, children }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="grid size-10 cursor-pointer place-items-center rounded-lg border border-[var(--night-line)] text-white focus-visible:outline-2 focus-visible:outline-[var(--hivis)] sm:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="site-dark w-[86%] gap-0 border-[var(--line)] p-0">
          <SheetHeader className="border-b border-[var(--line)] px-5 py-4">
            <SheetTitle className="font-heading text-lg font-extrabold">
              {label}
            </SheetTitle>
          </SheetHeader>
          <nav className="flex flex-1 flex-col px-3 py-2">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex min-h-14 items-center justify-between rounded-xl px-2 font-heading text-2xl font-extrabold tracking-tight"
              >
                {item.label}
                <ArrowRight aria-hidden className="size-5 text-[var(--muted-foreground)]" />
              </Link>
            ))}
            <div className="mt-4 px-2">{children}</div>
            <Link
              href="/uzklausa"
              onClick={() => setOpen(false)}
              className="mx-2 mb-4 mt-auto flex min-h-14 items-center justify-center gap-2 rounded-lg bg-[var(--hivis)] text-lg font-bold text-[var(--night)]"
            >
              {cta}
              <ArrowRight aria-hidden className="size-5" />
            </Link>
          </nav>
        </SheetContent>
      </Sheet>
    </>
  );
}
