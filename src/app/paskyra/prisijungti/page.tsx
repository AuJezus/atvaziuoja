import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { ProLoginForm } from "@/components/pro/login-form";
import { getCurrentPro } from "@/lib/pro/auth";

export const metadata = { title: "Prisijungimas" };

type Props = { searchParams: Promise<{ klaida?: string }> };

export default async function ProLoginPage({ searchParams }: Props) {
  if (await getCurrentPro()) redirect("/paskyra");
  const { klaida } = await searchParams;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Logo onDark />
        <h1 className="font-heading mt-8 text-3xl leading-tight font-bold tracking-[-0.02em]">
          Meistro paskyra
        </h1>
        <p className="mt-2 text-[15px] text-[var(--pro-muted)]">
          Darbai, kalendorius ir pajamos vienoje vietoje. Slaptažodžio nereikia:
          atsiųsime nuorodą el. paštu arba SMS žinute.
        </p>
        {klaida && (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-[var(--pro-danger)] px-4 py-3 text-sm font-semibold text-[var(--pro-danger)]"
          >
            Nuoroda nebegalioja arba jau panaudota. Paprašykite naujos.
          </p>
        )}
        <ProLoginForm />
        <p className="mt-8 text-sm text-[var(--pro-muted)]">
          Dar nesate užsiregistravę?{" "}
          <Link
            href="/meistrams"
            className="pro-link rounded font-bold text-[var(--pro-lime)] underline-offset-4 hover:underline"
          >
            Tapkite Atvažiuoja meistru
          </Link>
        </p>
      </div>
    </div>
  );
}
