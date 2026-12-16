import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";
import { LogOut, Plus } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ProNav } from "@/components/pro/pro-nav";
import { proLogoutAction } from "@/lib/pro/actions";
import { requirePro } from "@/lib/pro/auth";
import { Analytics } from "@/components/analytics/analytics";
import { isTestPro } from "@/lib/admin-rules";

export default async function ProAppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const pro = await requirePro();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl">
      <Analytics dashboard={{ proId: pro.id, isTest: isTestPro(pro) }} />
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-[var(--pro-line)] px-4 py-6 md:flex">
        <Link href="/darbastalis" className="pro-link rounded-lg px-2">
          <Logo onDark />
        </Link>
        <Link
          href="/darbastalis/darbai/naujas"
          className="pro-btn pro-btn-primary"
        >
          <Plus aria-hidden className="size-5" />
          Naujas darbas
        </Link>
        <ProNav variant="side" />
        <div className="mt-auto border-t border-[var(--pro-line)] pt-4">
          <p className="truncate px-2 text-sm font-bold">{pro.name}</p>
          <form action={proLogoutAction}>
            <SubmitButton className="pro-link mt-1 flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-sm font-semibold text-[var(--pro-muted)] hover:text-[var(--pro-text)]">
              <LogOut aria-hidden className="size-4" />
              Atsijungti
            </SubmitButton>
          </form>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:px-10 md:pt-10 md:pb-12">
        {children}
      </main>

      <ProNav variant="bottom" />
    </div>
  );
}
