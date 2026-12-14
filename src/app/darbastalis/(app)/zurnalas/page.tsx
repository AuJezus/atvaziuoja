import Link from "next/link";
import { Download, Trash2 } from "lucide-react";
import { proJournalKinds } from "@/db/schema";
import { FormError, PageHeader, SavedNote } from "@/components/pro/ui";
import { requirePro } from "@/lib/pro/auth";
import {
  addJournalEntryAction,
  deleteJournalEntryAction,
} from "@/lib/pro/document-actions";
import { DOCS_PATH } from "@/lib/pro/documents";
import {
  JOURNAL_KIND_LABEL,
  JOURNAL_PATH,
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
            <p className="pro-eyebrow">Išlaidos {year} m.</p>
            <p className="font-heading mt-1 text-4xl font-bold">
              {formatMoney(totals.expenses)}
            </p>
            <p className="mt-1 text-sm text-[var(--pro-muted)]">
              Jei taikote 30 % išlaidų taisyklę, išlaidų rinkti nereikia: 30 %
              nuo pajamų būtų {formatMoney(totals.income * 0.3)}.
            </p>
          </div>
        </section>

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
                          <button
                            type="submit"
                            aria-label={`Ištrinti įrašą: ${row.content}`}
                            className="pro-btn pro-btn-quiet pro-btn-sm px-3"
                          >
                            <Trash2 aria-hidden className="size-4" />
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}

        <form
          id="naujas"
          action={addJournalEntryAction}
          className="pro-card flex scroll-mt-6 flex-col gap-4"
        >
          <div>
            <p className="pro-eyebrow">Pridėti įrašą ranka</p>
            <p className="mt-1 text-sm text-[var(--pro-muted)]">
              Išlaidoms arba pajamoms, kurių sąskaitą išrašėte ne čia.
            </p>
          </div>
          <FormError
            show={Boolean(query.klaida)}
            text="Patikrinkite įrašą: data ne vėlesnė už šiandieną, suma didesnė už nulį, dokumentas ir turinys užpildyti."
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="pro-label" htmlFor="entry-kind">
                Rūšis
              </label>
              <select
                id="entry-kind"
                name="kind"
                defaultValue="goods"
                className="pro-input"
              >
                {proJournalKinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {JOURNAL_KIND_LABEL[kind]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="pro-label" htmlFor="entry-date">
                Data
              </label>
              <input
                id="entry-date"
                name="date"
                type="date"
                required
                defaultValue={today}
                max={today}
                className="pro-input"
              />
            </div>
          </div>
          <div>
            <label className="pro-label" htmlFor="entry-document">
              Dokumentas: data, pavadinimas, numeris
            </label>
            <input
              id="entry-document"
              name="document"
              required
              minLength={2}
              maxLength={200}
              placeholder="Pvz., 2026-12-10 kasos kvitas Nr. 123/45"
              className="pro-input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
            <div>
              <label className="pro-label" htmlFor="entry-content">
                Už ką
              </label>
              <input
                id="entry-content"
                name="content"
                required
                minLength={2}
                maxLength={200}
                placeholder="Pvz., maišytuvas ir žarnelės"
                className="pro-input"
              />
            </div>
            <div>
              <label className="pro-label" htmlFor="entry-amount">
                Suma, €
              </label>
              <input
                id="entry-amount"
                name="amount"
                required
                inputMode="decimal"
                pattern="[0-9]+([.,][0-9]{1,2})?"
                placeholder="0"
                className="pro-input"
              />
            </div>
          </div>
          <button type="submit" className="pro-btn">
            Pridėti įrašą
          </button>
        </form>

        <p className="text-sm text-[var(--pro-muted)]">
          Įrašai žurnale turi atsirasti iki kito mėnesio paskutinės dienos, o
          žurnalą reikia saugoti 10 metų. Atsisiųstą failą atidarykite „Excel“
          ir laikykite kartu su sąskaitomis.
        </p>
      </div>
    </div>
  );
}
