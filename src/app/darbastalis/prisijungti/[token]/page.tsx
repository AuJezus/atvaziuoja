import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { AutoLogin } from "@/components/pro/auto-login";
import { PRO_LOGIN_PATH, isLoginTokenValid } from "@/lib/pro/auth";

export const metadata = { title: "Prisijungimas" };

type Props = { params: Promise<{ token: string }> };

/**
 * The page signs the pro in by itself once it runs in a browser. A plain
 * fetch of the URL (link previews, most mail scanners) changes nothing,
 * because the token is only used by the POST the page sends.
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
          Sveiki sugrįžę
        </h1>
        <AutoLogin token={token} />
      </div>
    </div>
  );
}
