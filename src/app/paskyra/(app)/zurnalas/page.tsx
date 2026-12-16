import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";
import { Download, Trash2 } from "lucide-react";
import { JournalEntryForm } from "@/components/pro/journal-entry-form";
import { FormError, PageHeader, SavedNote } from "@/components/pro/ui";
import { requirePro } from "@/lib/pro/auth";
import {
  deleteJournalEntryAction,
  setExpenseMethodAction,
} from "@/lib/pro/document-actions";
import { DOCS_PATH } from "@/lib/pro/documents";
import {
  JOURNAL_KIND_LABEL,
  JOURNAL_PATH,
  RECEIPT_ONLY_LIMIT,
  VAT_THRESHOLD,
  incomeLast12Months,
  journalTotals,
  loadJournal,
} from "@/lib/pro/journal";
import { formatMoney } from "@/lib/pro/money";
import { dayKey, formatMonth, serverNow } from "@/lib/pro/time";
import { cn } from "@/lib/utils";

export const metadata = { title: "Pajamų žurnalas" };

type Props = {
  searchParams: Promise<{ m?: string; klaida?: string; issaugota?: string }>;
};

export default async function ProJournalPage({ searchParams }: Props) {
  const pro = await requirePro();
  const query = await searchParams;
  const today = dayKey(serverNow());
  const thisYear = Number(today.slice(0, 4));
  const year =
    query.m && /^20\d{2}$/.test(query.m) && Number(query.m) <= thisYear
      ? Number(query.m)
      : thisYear;

  const [rows, last12] = await Promise.all([
    loadJournal(pro.id, `${year}-01-01`, `${year}-12-31`),
    incomeLast12Months(pro.id, today),
  ]);
  const totals = journalTotals(rows);
  const method = pro.expenseMethod;
  const flat = method === "flat";
  const vatShare = Math.min(last12 / VAT_THRESHOLD, 1);
  const vatNear = vatShare >= 0.8;

  // Line numbers run through the year; months are only a visual grouping.
  const numbered = rows.map((row, index) => ({ ...row, no: index + 1 }));
  const months = new Map<string, typeof numbered>();
  for (const row of numbered) {
    const key = row.date.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), row]);
  }

  return (
    <div className="pro-rise mx-auto max-w-3xl">
      <PageHeader
        title="Pajamų žurnalas"
        subtitle="Pajamų ir išlaidų apskaitos žurnalas pagal VMI formą."
        action={
          <a
            href={`${JOURNAL_PATH}/csv?m=${year}`}
            className="pro-btn pro-btn-primary"
          >
            <Download aria-hidden className="size-4" />
            Atsisiųsti {year} m.
          </a>
        }
      />

      <div className="flex flex-col gap-4">
        <SavedNote show={Boolean(query.issaugota)} />

        <nav aria-label="Metai" className="flex gap-2">
          {[thisYear - 2, thisYear - 1, thisYear].map((item) => (
            <Link
              key={item}
              href={`${JOURNAL_PATH}?m=${item}`}
              aria-current={item === year ? "page" : undefined}
              className={cn(
                "pro-btn pro-btn-sm flex-1",
                item === year && "pro-btn-primary",
              )}
            >
              {item}
            </Link>
          ))}
        </nav>

        <section className="pro-card grid gap-4 sm:grid-cols-2">
          <div>
            <p className="pro-eyebrow">Pajamos {year} m.</p>
            <p className="font-heading mt-1 text-4xl font-bold text-[var(--pro-lime)]">
              {formatMoney(totals.income)}
            </p>
            <p className="mt-1 text-sm text-[var(--pro-muted)]">
              Skaičiuojamos tą dieną, kai klientas sumokėjo.
            </p>
          </div>
          <div>
            <p className="pro-eyebrow">
              {flat ? "Išlaidos · 30 % taisyklė" : `Išlaidos ${year} m.`}
            </p>
            <p className="font-heading mt-1 text-4xl font-bold">
              {formatMoney(flat ? totals.income * 0.3 : totals.expenses)}
            </p>
            <p className="mt-1 text-sm text-[var(--pro-muted)]">
              {flat
                ? "Skaičiuojama pati nuo pajamų. Čekių rinkti nereikia."
                : method === "actual"
                  ? "Tik išlaidos, kurioms turite dokumentą."
                  : "Pasirinkite žemiau, kaip skaičiuojate išlaidas."}
            </p>
          </div>
        </section>

        {method ? (
          <form
            action={setExpenseMethodAction}
            className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--pro-muted)]"
          >
            <span>
              {flat
                ? "Išlaidas skaičiuojate pagal 30 % taisyklę."
                : "Skaičiuojate tikras išlaidas su dokumentais."}
            </span>
            <SubmitButton
              name="method"
              value={flat ? "actual" : "flat"}
              className="pro-link min-h-11 rounded-lg font-bold text-[var(--pro-text)] underline underline-offset-4"
            >
              {flat ? "Noriu vesti tikras išlaidas" : "Pereiti prie 30 %"}
            </SubmitButton>
          </form>
        ) : (
          <form
            action={setExpenseMethodAction}
            className="pro-card flex flex-col gap-3"
          >
            <div>
              <p className="font-heading text-xl font-bold">
                Kaip skaičiuojate išlaidas?
              </p>
              <p className="mt-1 text-sm text-[var(--pro-muted)]">
                Galėsite pakeisti bet kada. Kurį būdą taikyti, galutinai
                pasirenkate teikdami metinę deklaraciją.
              </p>
            </div>
            <SubmitButton
              name="method"
              value="flat"
              className="pro-link rounded-2xl bg-[var(--pro-lime)] p-4 text-left text-[var(--pro-lime-ink)]"
            >
              <span className="block text-base font-bold">
                30 % nuo pajamų, be jokių čekių
              </span>
              <span className="mt-0.5 block text-sm font-medium">
                Paprasčiausia. Tinka daugumai meistrų, kurie parduoda savo
                darbą, o ne medžiagas.
              </span>
            </SubmitButton>
            <SubmitButton
              name="method"
              value="actual"
              className="pro-link rounded-2xl border border-[var(--pro-line)] bg-[var(--pro-raised)] p-4 text-left"
            >
              <span className="block text-base font-bold">
                Tikros išlaidos su dokumentais
              </span>
              <span className="mt-0.5 block text-sm text-[var(--pro-muted)]">
                Apsimoka, kai išlaidos didesnės nei 30 % pajamų. Kiekvienai
                reikia čekio arba sąskaitos.
              </span>
            </SubmitButton>
          </form>
        )}

        <section className="pro-card">
          <div className="flex items-baseline justify-between gap-3">
            <p className="pro-eyebrow">PVM riba · paskutiniai 12 mėn.</p>
            <p className="text-sm font-bold">
              {formatMoney(last12)} iš {formatMoney(VAT_THRESHOLD)}
            </p>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={VAT_THRESHOLD}
            aria-valuenow={Math.round(Math.min(last12, VAT_THRESHOLD))}
            aria-label="Pajamos iki PVM ribos"
            className="mt-3 h-3 overflow-hidden rounded-full bg-[var(--pro-raised)]"
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(vatShare * 100, 2)}%`,
                background: vatNear ? "var(--pro-danger)" : "var(--pro-lime)",
              }}
            />
          </div>
          <p
            className={cn(
              "mt-2 text-sm",
              vatNear
                ? "font-semibold text-[var(--pro-danger)]"
                : "text-[var(--pro-muted)]",
            )}
          >
            {vatNear
              ? "Artėjate prie ribos. Ją viršijus reikia registruotis PVM mokėtoju, pasitarkite su buhalteriu."
              : "Kol per 12 mėnesių neviršijate šios sumos, PVM mokėtoju registruotis neprivaloma."}
          </p>
        </section>

        {rows.length === 0 ? (
          <section className="pro-card border-dashed py-6">
            <p className="font-heading text-lg font-bold">
              {year} m. įrašų dar nėra
            </p>
            <p className="mt-1 text-sm text-[var(--pro-muted)]">
              Žurnalas pildosi pats: kai{" "}
              <Link href={DOCS_PATH} className="pro-link rounded underline">
                sąskaitą
              </Link>{" "}
              pažymite apmokėta, čia atsiranda pajamų eilutė.
            </p>
          </section>
        ) : (
          [...months.entries()].reverse().map(([month, items]) => {
            const sum = journalTotals(items);
            return (
              <section key={month} aria-labelledby={`m-${month}`}>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <h2 id={`m-${month}`} className="pro-eyebrow">
                    {formatMonth(month)}
                  </h2>
                  <p className="text-sm font-bold">
                    +{formatMoney(sum.income)}
                    {sum.expenses > 0 ? ` · −${formatMoney(sum.expenses)}` : ""}
                  </p>
                </div>
                <ul className="pro-card flex flex-col divide-y divide-[var(--pro-line)] py-1">
                  {[...items].reverse().map((row) => (
                    <li
                      key={row.entryId ?? row.documentId}
                      className="flex items-center gap-3 py-3"
                    >
                      <span className="w-7 shrink-0 text-sm text-[var(--pro-muted)]">
                        {row.no}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-bold">
                          {row.content}
                        </p>
                        <p className="text-sm break-words text-[var(--pro-muted)]">
                          {row.date} ·{" "}
                          {row.documentId ? (
                            <Link
                              href={`${DOCS_PATH}/${row.documentId}`}
                              className="pro-link rounded underline underline-offset-2"
                            >
                              {row.document}
                            </Link>
                          ) : (
                            row.document
                          )}
                        </p>
                        {row.kind !== "income" && (
                          <p className="text-xs text-[var(--pro-muted)]">
                            {JOURNAL_KIND_LABEL[row.kind]}
                            {row.hasPhoto && row.entryId && (
                              <>
                                {" · "}
                                <a
                                  href={`${JOURNAL_PATH}/nuotrauka/${row.entryId}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="pro-link rounded font-bold text-[var(--pro-text)] underline underline-offset-2"
                                >
                                  Nuotrauka
                                </a>
                              </>
                            )}
                          </p>
                        )}
                      </div>
                      <span
                        className={cn(
                          "shrink-0 text-[15px] font-bold whitespace-nowrap",
                          row.kind === "income" && "text-[var(--pro-lime)]",
                        )}
                      >
                        {row.kind === "income" ? "+" : "−"}
                        {formatMoney(row.amount)}
                      </span>
                      {row.entryId && (
                        <form action={deleteJournalEntryAction}>
                          <input type="hidden" name="id" value={row.entryId} />
                          <input type="hidden" name="year" value={year} />
                          <SubmitButton
                            aria-label={`Ištrinti įrašą: ${row.content}`}
                            className="pro-btn pro-btn-quiet pro-btn-sm px-3"
                          >
                            <Trash2 aria-hidden className="size-4" />
                          </SubmitButton>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}

        <div id="naujas" className="flex scroll-mt-6 flex-col gap-4">
          <FormError
            show={Boolean(query.klaida)}
            text="Patikrinkite įrašą: suma didesnė už nulį, data ne vėlesnė už šiandieną, parašyta, už ką."
          />
          {method === "actual" && (
            <section className="pro-card flex flex-col gap-4">
              <div>
                <p className="pro-eyebrow">Pridėti išlaidą</p>
                <p className="mt-1 text-sm text-[var(--pro-muted)]">
                  Čekio užtenka iki {RECEIPT_ONLY_LIMIT} €. Brangesniam
                  pirkiniui reikia sąskaitos faktūros.
                </p>
              </div>
              <JournalEntryForm
                mode="expense"
                today={today}
                receiptLimit={RECEIPT_ONLY_LIMIT}
              />
            </section>
          )}
          <details className="pro-card group">
            <summary className="pro-link flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-[15px] font-bold">
              Pridėti pajamas, kurių sąskaitą išrašėte ne čia
              <span
                aria-hidden
                className="text-xl text-[var(--pro-muted)] group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <div className="mt-4">
              <JournalEntryForm
                mode="income"
                today={today}
                receiptLimit={RECEIPT_ONLY_LIMIT}
              />
            </div>
          </details>
        </div>

        <p className="text-sm text-[var(--pro-muted)]">
          Įrašai žurnale turi atsirasti iki kito mėnesio paskutinės dienos, o
          žurnalą reikia saugoti 10 metų. Atsisiųstą failą atidarykite „Excel“
          ir laikykite kartu su sąskaitomis.
        </p>
      </div>
    </div>
  );
}
