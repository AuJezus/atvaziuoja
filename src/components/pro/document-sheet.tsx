import type { ProDocument } from "@/db/schema";
import { KIND_TITLE, docNumber } from "@/lib/pro/documents";
import {
  euroWords,
  formatMoney,
  formatQty,
  fromCents,
  lineTotal,
  toCents,
} from "@/lib/pro/money";

export type PayTarget = {
  name: string;
  iban: string;
  bank: string | null;
  /** What the customer types as the payment purpose. */
  purpose: string;
};

/** "LT12 7300 0101 2345 6789": easier to read and to compare by eye. */
export function formatIban(iban: string) {
  return iban.replace(/\s/g, "").replace(/(.{4})(?=.)/g, "$1 ");
}

/**
 * Bank details for paying an invoice. The details frozen on the invoice win;
 * an invoice issued before the fixer added a bank account falls back to the
 * account they have now, because that is where the money has to go.
 */
export function payTarget(
  doc: ProDocument,
  current?: { iban: string | null; bank: string | null } | null,
): PayTarget | null {
  if (doc.kind !== "invoice") return null;
  const source = doc.seller.iban ? doc.seller : current;
  if (!source?.iban) return null;
  return {
    name: doc.seller.legalName,
    iban: source.iban,
    bank: source.bank,
    purpose: `Sąskaita ${docNumber(doc)}`,
  };
}

function Party({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-bold tracking-[0.08em] text-neutral-500 uppercase">
        {label}
      </p>
      <div className="mt-1 text-sm leading-relaxed break-words">{children}</div>
    </div>
  );
}

function Signature({ label, name }: { label: string; name: string }) {
  return (
    <div>
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 border-b border-neutral-400 pb-1 text-sm font-semibold">
        {name}
      </p>
    </div>
  );
}

/**
 * The document as the customer gets it: a white sheet, also what the browser
 * prints or saves as PDF. `invoice` is the paid invoice of a cash receipt.
 */
export function DocumentSheet({
  doc,
  invoice,
  payTo,
}: {
  doc: ProDocument;
  invoice?: ProDocument | null;
  /** Where to pay an invoice; see payTarget. */
  payTo?: PayTarget | null;
}) {
  const { seller, buyer } = doc;
  const isReceipt = doc.kind === "receipt";
  const rounding = invoice
    ? fromCents(toCents(doc.total) - toCents(invoice.total))
    : 0;

  return (
    <article className="doc-sheet relative overflow-hidden rounded-2xl bg-white p-5 text-neutral-900 shadow-2xl sm:p-8">
      {doc.status === "void" && (
        <p
          aria-hidden
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-5xl font-black tracking-widest text-red-600/20 uppercase sm:text-7xl"
          style={{ transform: "rotate(-24deg)" }}
        >
          Anuliuota
        </p>
      )}
      <header className="flex items-start justify-between gap-3 border-b-2 border-neutral-900 pb-4">
        <div>
          <h2 className="text-xl leading-tight font-extrabold tracking-tight uppercase sm:text-2xl">
            {KIND_TITLE[doc.kind]}
          </h2>
          <p className="mt-1 text-sm font-semibold">Serija {docNumber(doc)}</p>
          {doc.status === "void" && (
            <p className="mt-1 text-sm font-bold text-red-700">
              Dokumentas anuliuotas
            </p>
          )}
        </div>
        <dl className="shrink-0 text-right text-sm">
          <dt className="text-xs text-neutral-500">Data</dt>
          <dd className="font-semibold">{doc.issueDate}</dd>
          {doc.dueDate && (
            <>
              <dt className="mt-1 text-xs text-neutral-500">
                {doc.kind === "quote" ? "Galioja iki" : "Apmokėti iki"}
              </dt>
              <dd className="font-semibold">{doc.dueDate}</dd>
            </>
          )}
        </dl>
      </header>

      <div className="grid gap-5 py-5 sm:grid-cols-2">
        <Party label={isReceipt ? "Pinigus priėmė" : "Pardavėjas"}>
          <p className="font-bold">{seller.legalName}</p>
          <p>Individualios veiklos pažymos Nr. {seller.certNo}</p>
          <p>{seller.address}</p>
          {!isReceipt && seller.phone && <p>Tel. {seller.phone}</p>}
          {!isReceipt && seller.email && <p>{seller.email}</p>}
        </Party>
        <Party label={isReceipt ? "Pinigus sumokėjo" : "Pirkėjas"}>
          <p className="font-bold">{buyer.name}</p>
          {buyer.code && <p>Kodas {buyer.code}</p>}
          {buyer.address && <p>{buyer.address}</p>}
        </Party>
      </div>

      {isReceipt ? (
        <dl className="grid gap-3 border-y border-neutral-300 py-4 text-sm">
          <div>
            <dt className="text-xs text-neutral-500">Už ką sumokėta</dt>
            <dd className="font-semibold">
              {invoice
                ? `Pagal sąskaitą faktūrą, serija ${docNumber(invoice)}, ${invoice.issueDate}`
                : "Už suteiktas paslaugas"}
            </dd>
          </div>
          {invoice && (
            <div className="flex justify-between gap-3">
              <dt>Sąskaitos suma</dt>
              <dd className="font-semibold">{formatMoney(invoice.total)}</dd>
            </div>
          )}
          {invoice && (
            <div className="flex justify-between gap-3">
              <dt>Apvalinimo suma</dt>
              <dd className="font-semibold">{formatMoney(rounding)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-3">
            <dt className="font-bold">Sumokėta grynaisiais</dt>
            <dd className="text-2xl font-extrabold">
              {formatMoney(doc.total)}
            </dd>
          </div>
        </dl>
      ) : (
        <>
          <div className="-mx-1">
            <table className="w-full border-collapse text-[13px] sm:text-sm">
              <thead>
                <tr className="border-b border-neutral-900 text-left text-[11px] tracking-[0.06em] text-neutral-500 uppercase">
                  <th className="hidden w-8 px-1 py-2 font-bold sm:table-cell">
                    Nr.
                  </th>
                  <th className="px-1 py-2 font-bold">Pavadinimas</th>
                  <th className="px-1 py-2 text-right font-bold">Kiekis</th>
                  <th className="px-1 py-2 text-right font-bold">Kaina</th>
                  <th className="px-1 py-2 text-right font-bold">Suma</th>
                </tr>
              </thead>
              <tbody>
                {doc.lines.map((line, index) => (
                  <tr
                    key={index}
                    className="border-b border-neutral-200 align-top"
                  >
                    <td className="hidden px-1 py-2 text-neutral-500 sm:table-cell">
                      {index + 1}
                    </td>
                    <td className="px-1 py-2 font-medium break-words">
                      {line.name}
                    </td>
                    <td className="px-1 py-2 text-right whitespace-nowrap">
                      {formatQty(line.qty)} {line.unit}
                    </td>
                    <td className="px-1 py-2 text-right whitespace-nowrap">
                      {formatMoney(line.price)}
                    </td>
                    <td className="px-1 py-2 text-right font-semibold whitespace-nowrap">
                      {formatMoney(lineTotal(line))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-baseline justify-between gap-3 pt-4">
            <p className="text-sm font-bold uppercase">
              {doc.kind === "quote" ? "Preliminari suma" : "Iš viso mokėti"}
            </p>
            <p className="text-2xl font-extrabold">{formatMoney(doc.total)}</p>
          </div>
        </>
      )}

      <p className="mt-2 text-sm">
        <span className="text-neutral-500">Suma žodžiu: </span>
        <span className="font-semibold">{euroWords(doc.total)}</span>
      </p>
      {!isReceipt && (
        <p className="mt-1 text-xs text-neutral-500">
          PVM neskaičiuojamas: pardavėjas nėra PVM mokėtojas.
        </p>
      )}
      {doc.kind === "quote" && (
        <p className="mt-1 text-xs text-neutral-500">
          Sąmata yra kainos pasiūlymas, o ne apskaitos dokumentas. Galutinė suma
          nurodoma sąskaitoje faktūroje.
        </p>
      )}
      {doc.note && (
        <p className="mt-4 rounded-lg bg-neutral-100 p-3 text-sm whitespace-pre-line">
          {doc.note}
        </p>
      )}

      {doc.kind === "invoice" && doc.status === "issued" && doc.paidDate && (
        <p className="mt-5 rounded-lg border border-neutral-300 p-3 text-sm font-semibold">
          Apmokėta {doc.paidDate}
          {doc.paidMethod === "cash" ? ", grynaisiais" : ", banko pavedimu"}.
        </p>
      )}
      {doc.kind === "invoice" &&
        doc.status === "issued" &&
        !doc.paidDate &&
        payTo && (
          <section className="mt-5 rounded-lg border border-neutral-300 p-3 sm:p-4">
            <h3 className="text-[11px] font-bold tracking-[0.08em] text-neutral-500 uppercase">
              Apmokėjimas banko pavedimu
            </h3>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-neutral-500">Gavėjas</dt>
              <dd className="font-semibold break-words">{payTo.name}</dd>
              <dt className="text-neutral-500">Sąskaita</dt>
              <dd className="font-semibold break-all">
                {formatIban(payTo.iban)}
              </dd>
              {payTo.bank && (
                <>
                  <dt className="text-neutral-500">Bankas</dt>
                  <dd className="font-semibold">{payTo.bank}</dd>
                </>
              )}
              <dt className="text-neutral-500">Suma</dt>
              <dd className="font-semibold">{formatMoney(doc.total)}</dd>
              <dt className="text-neutral-500">Paskirtis</dt>
              <dd className="font-semibold">{payTo.purpose}</dd>
              {doc.dueDate && (
                <>
                  <dt className="text-neutral-500">Apmokėti iki</dt>
                  <dd className="font-semibold">{doc.dueDate}</dd>
                </>
              )}
            </dl>
          </section>
        )}

      {doc.kind === "invoice" && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <Signature label="Sąskaitą išrašė" name={seller.legalName} />
          <Signature label="Sąskaitą gavo" name={buyer.name} />
        </div>
      )}
      {isReceipt && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <Signature label="Pinigus priėmė" name={seller.legalName} />
          <Signature label="Pinigus sumokėjo" name={buyer.name} />
        </div>
      )}
    </article>
  );
}
