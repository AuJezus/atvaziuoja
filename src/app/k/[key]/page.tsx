import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SubmitButton } from "@/components/pro/pending";
import { proTradeIds, proTradeLabel } from "@/config/pro-options";
import {
  leadOwnName,
  loadLeadByKey,
  proOfLead,
} from "@/lib/pro/lead-invites";
import {
  answerInviteAction,
  openDashboardFromInviteAction,
} from "@/lib/pro/lead-join-actions";
import { trackLead } from "@/lib/server-analytics";

type Props = { params: Promise<{ key: string }> };

const NEXT_STEPS = [
  "Kai klientui Vilniuje reikės jūsų srities meistro, atsiųsime SMS su darbu: kas, kur ir kada.",
  "Tinka? Paspaudžiate nuorodą, nurodote savo kainą ir kada galite atvykti. Netinka? Tiesiog nieko nedarote.",
  "Klientui sutikus gaunate jo adresą ir telefoną ir dėl visko tariatės tiesiogiai.",
];

/**
 * Where the invitation text leads: we already know the fixer's number and
 * trade from their public ad, so joining is one tap, not a form.
 */
export default async function JoinPage({ params }: Props) {
  const { key } = await params;
  const lead = await loadLeadByKey(key);
  if (!lead) notFound();
  const pro = lead.status === "joined" ? await proOfLead(lead) : null;

  // Link previews and scanners open the page too; count people only.
  const agent = (await headers()).get("user-agent") ?? "";
  if (agent && !/bot|crawl|spider|preview|scan|fetch|curl|monitor/i.test(agent)) {
    trackLead(lead.id, "invite_viewed", { status: lead.status });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-4 py-6 md:py-10">
      <header>
        <p className="pro-eyebrow">Kvietimas meistrui · Vilnius</p>
        <h1 className="font-heading mt-1 text-[28px] leading-tight font-bold tracking-[-0.02em] md:text-4xl">
          {pro
            ? "Jūs prisijungėte"
            : "Klientų užsakymai SMS žinute. Nemokamai."}
        </h1>
        {!pro && (
          <p className="mt-2 text-base text-[var(--pro-muted)]">
            Atvažiuoja.lt priima vilniečių užsakymus smulkiems namų darbams ir
            perduoda juos meistrams. Jūs renkatės, kuriuos darbus imti, ir
            patys nustatote kainą.
          </p>
        )}
      </header>

      {pro ? (
        <section className="rounded-3xl bg-[var(--pro-lime)] p-5 text-[var(--pro-lime-ink)]">
          <p className="flex items-center gap-2 text-lg font-bold">
            <Check aria-hidden className="size-6" />
            Ačiū! Jūs meistrų sąraše.
          </p>
          <p className="mt-1 text-[15px] font-semibold">
            Darbo pasiūlymus siųsime SMS žinute numeriu {pro.phone}. Sritys:{" "}
            {pro.trades.map(proTradeLabel).join(", ")}.
          </p>
          <form action={openDashboardFromInviteAction} className="mt-3">
            <input type="hidden" name="key" value={key} />
            <SubmitButton className="pro-btn min-h-12 w-full text-base">
              Atidaryti savo paskyrą
            </SubmitButton>
          </form>
          <p className="mt-2 text-sm font-semibold">
            Paskyroje galite nurodyti darbo laiką, kad siūlytume tik jums
            tinkamu metu. Ten pat yra nemokamas kalendorius ir sąskaitos.
          </p>
        </section>
      ) : (
        <form action={answerInviteAction} className="grid gap-3">
          <input type="hidden" name="key" value={key} />
          <div>
            <label htmlFor="name" className="pro-label">
              Kaip į jus kreiptis
            </label>
            <input
              id="name"
              name="name"
              className="pro-input"
              maxLength={120}
              autoComplete="name"
              placeholder="Vardas arba įmonės pavadinimas"
              defaultValue={leadOwnName(lead.name)}
            />
          </div>
          <fieldset>
            <legend className="pro-label">Kokius darbus imate</legend>
            <div className="grid grid-cols-2 gap-2">
              {proTradeIds.map((id) => (
                <label
                  key={id}
                  className="pro-card flex min-h-12 cursor-pointer items-center gap-2.5 !py-2.5 text-[15px] font-semibold"
                >
                  <input
                    type="checkbox"
                    name="trades"
                    value={id}
                    defaultChecked={lead.trades.includes(id)}
                    className="size-5 accent-[var(--pro-lime)]"
                  />
                  {proTradeLabel(id)}
                </label>
              ))}
            </div>
          </fieldset>
          <SubmitButton
            name="answer"
            value="join"
            className="pro-btn pro-btn-primary min-h-14 text-base"
          >
            <Check aria-hidden className="size-5" />
            Siųskite man užsakymus
          </SubmitButton>
          <p className="text-sm text-[var(--pro-muted)]">
            Paspaudę sutinkate, kad darbo pasiūlymus siųstume SMS žinute
            numeriu {lead.phone}. Nieko nekainuoja ir niekuo neįsipareigojate:
            pirmus tris mėnesius jokio mokesčio neimame, o atsisakyti galite
            bet kada.
          </p>
        </form>
      )}

      <section className="pro-card">
        <h2 className="text-sm font-bold">Kas bus toliau</h2>
        <ol className="mt-2 grid gap-2.5">
          {NEXT_STEPS.map((step, index) => (
            <li key={step} className="flex gap-3 text-sm">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--pro-raised)] text-xs font-bold">
                {index + 1}
              </span>
              <span className="text-[var(--pro-muted)]">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {!pro && (
        <section className="pro-card">
          <h2 className="text-sm font-bold">Kodėl gavote šią žinutę?</h2>
          <p className="mt-1 text-sm text-[var(--pro-muted)]">
            Jūsų numerį radome viešame jūsų paslaugų skelbime. Rašome tik
            tada, kai klientui reikia jūsų srities meistro.
          </p>
          {lead.status === "stopped" ? (
            <p className="mt-3 text-sm font-semibold">
              Daugiau žinučių nebesiųsime.
            </p>
          ) : (
            <form action={answerInviteAction} className="mt-3">
              <input type="hidden" name="key" value={key} />
              <SubmitButton
                name="answer"
                value="stop"
                className="pro-link text-sm font-semibold underline"
              >
                Daugiau man neberašykite
              </SubmitButton>
            </form>
          )}
        </section>
      )}

      <footer className="mt-auto flex items-center justify-between gap-3 pt-6 text-sm text-[var(--pro-muted)]">
        <Link
          href="/meistrams"
          className="pro-link rounded-lg font-semibold underline"
        >
          Daugiau apie Atvažiuoja.lt
        </Link>
        <Link href="/" className="pro-link rounded-lg" aria-label="Atvažiuoja.lt">
          <Logo onDark />
        </Link>
      </footer>
    </main>
  );
}
