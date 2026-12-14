import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";
import {
  BookOpenText,
  ChevronRight,
  LogOut,
  Settings,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/pro/ui";
import { proLogoutAction } from "@/lib/pro/actions";
import { requirePro } from "@/lib/pro/auth";

export const metadata = { title: "Daugiau" };

const links = [
  {
    href: "/darbastalis/zurnalas",
    label: "Pajamų žurnalas",
    text: "Pajamos, išlaidos ir failas VMI",
    icon: BookOpenText,
  },
  {
    href: "/darbastalis/klientai",
    label: "Klientai",
    text: "Kontaktai ir darbų istorija",
    icon: Users,
  },
  {
    href: "/darbastalis/nustatymai",
    label: "Nustatymai",
    text: "Darbo laikas ir sąskaitų rekvizitai",
    icon: Settings,
  },
];

/** Phone-only hub for what does not fit in the five-tab bar. */
export default async function ProMorePage() {
  const pro = await requirePro();
  return (
    <div className="pro-rise mx-auto max-w-2xl">
      <PageHeader title="Daugiau" subtitle={pro.name} />
      <div className="flex flex-col gap-3">
        {links.map(({ href, label, text, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="pro-link pro-card flex items-center gap-3 transition-colors hover:border-[var(--pro-muted)]"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--pro-raised)]">
              <Icon aria-hidden className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold">{label}</span>
              <span className="block text-sm text-[var(--pro-muted)]">
                {text}
              </span>
            </span>
            <ChevronRight
              aria-hidden
              className="size-5 text-[var(--pro-muted)]"
            />
          </Link>
        ))}
        <form action={proLogoutAction}>
          <SubmitButton className="pro-btn w-full">
            <LogOut aria-hidden className="size-4" />
            Atsijungti
          </SubmitButton>
        </form>
      </div>
    </div>
  );
}
