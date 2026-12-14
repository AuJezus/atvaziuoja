import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { loginWithTokenAction } from "@/lib/pro/actions";
import { PRO_LOGIN_PATH, isLoginTokenValid } from "@/lib/pro/auth";

export const metadata = { title: "Prisijungimas" };

type Props = { params: Promise<{ token: string }> };

/**
 * Opening the link only shows a button. The token is spent by the POST, so
 * mail scanners and link previews that fetch the URL cannot burn it.
 */
export default async function ProLoginTokenPage({ params }: Props) {
  const { token } = await params;
  if (!(await isLoginTokenValid(token))) {
    redirect(`${PRO_LOGIN_PATH}?klaida=nuoroda`);
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Logo onDark />
        <h1 className="font-heading mt-8 text-3xl leading-tight font-bold tracking-[-0.02em]">
          Beveik viduje
        </h1>
        <p className="mt-2 text-[15px] text-[var(--pro-muted)]">
          Paspauskite mygtuką ir šiame įrenginyje liksite prisijungę.
        </p>
        <form action={loginWithTokenAction} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="pro-btn pro-btn-primary w-full">
            Prisijungti prie darbastalio
          </button>
        </form>
      </div>
    </div>
  );
}
