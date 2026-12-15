import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { Check, Phone } from "lucide-react";
import { db } from "@/db";
import { proDocuments, pros } from "@/db/schema";
import { Logo } from "@/components/brand/logo";
import {
  DocumentSheet,
  formatIban,
  payTarget,
} from "@/components/pro/document-sheet";
import { CopyValue, PrintButton } from "@/components/pro/document-tools";
import { acceptQuoteAction } from "@/lib/pro/document-actions";
import {
  KIND_TITLE,
  docNumber,
  loadDocumentByToken,
} from "@/lib/pro/documents";
import { formatMoney } from "@/lib/pro/money";
import { dayKey } from "@/lib/pro/time";

type Props = { params: Promise<{ token: string }> };

export default async function PublicDocumentPage({ params }: Props) {
  const { token } = await params;
  if (!/^[\w-]{20,40}$/.test(token)) notFound();
  const doc = await loadDocumentByToken(token);
  if (!doc) notFound();

  const [parent] = doc.parentId
    ? await db
        .select()
        .from(proDocuments)
        .where(
          and(
            eq(proDocuments.id, doc.parentId),
            eq(proDocuments.proId, doc.proId),
          ),
        )
        .limit(1)
    : [];
  const live = doc.status === "issued";
  const [owner] =
    doc.kind === "invoice" && !doc.seller.iban
      ? await db
          .select({ seller: pros.seller })
          .from(pros)
          .where(eq(pros.id, doc.proId))
          .limit(1)
      : [];
  const payTo = payTarget(doc, owner?.seller);
  const unpaid = live && doc.kind === "invoice" && !doc.paidDate;
  const phone = doc.seller.phone?.replace(/\s/g, "");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-4 px-4 py-6 md:py-10">
      <header className="no-print">
        <p className="pro-eyebrow">{doc.seller.legalName}</p>
        <h1 className="font-heading mt-1 text-[28px] leading-tight font-bold tracking-[-0.02em] md:text-4xl">
          {KIND_TITLE[doc.kind]} {docNumber(doc)}
        </h1>
        <p className="mt-1 text-base text-[var(--pro-muted)]">
          {formatMoney(doc.total)}
          {doc.kind === "invoice" && live
            ? doc.paidDate
              ? " · apmokėta"
              : doc.dueDate
                ? ` · apmokėti iki ${doc.dueDate}`
                : ""
            : ""}
        </p>
      </header>

      {doc.kind === "quote" && live && (
        <section className="no-print rounded-3xl bg-[var(--pro-lime)] p-5 text-[var(--pro-lime-ink)]">
          {doc.acceptedAt ? (
            <p className="flex items-center gap-2 text-lg font-bold">
              <Check aria-hidden className="size-6" />
              Sutikote su sąmata {dayKey(doc.acceptedAt.getTime())}
            </p>
          ) : (
            <form action={acceptQuoteAction} className="flex flex-col gap-3">
              <input type="hidden" name="token" value={token} />
              <p className="text-[15px] font-semibold">
                Tinka kaina? Paspauskite, ir meistras matys, kad sutinkate.
              </p>
              <button
                type="submit"
                className="pro-link inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[var(--pro-lime-ink)] px-5 text-base font-bold text-[var(--pro-lime)]"
              >
                <Check aria-hidden className="size-5" />
                Sutinku su sąmata
              </button>
            </form>
          )}
        </section>
      )}

      {unpaid && payTo && (
        <section className="no-print pro-card">
          <h2 className="font-heading text-lg font-bold">Kaip apmokėti</h2>
          <p className="mt-1 text-sm text-[var(--pro-muted)]">
            Padarykite pavedimą savo banke. Duomenis galite nukopijuoti.
          </p>
          <div className="mt-2 divide-y divide-[var(--pro-line)]">
            <CopyValue label="Gavėjas" value={payTo.name} />
            <CopyValue
              label={payTo.bank ? `Sąskaita · ${payTo.bank}` : "Sąskaita"}
              value={formatIban(payTo.iban)}
              copy={payTo.iban.replace(/\s/g, "")}
            />
            <CopyValue
              label="Suma"
              value={formatMoney(doc.total)}
              copy={doc.total.toFixed(2)}
            />
            <CopyValue label="Mokėjimo paskirtis" value={payTo.purpose} />
          </div>
        </section>
      )}

      <DocumentSheet
        doc={doc}
        invoice={doc.kind === "receipt" ? parent : null}
        payTo={payTo}
      />

      <section className="no-print grid grid-cols-2 gap-3">
        {phone && (
          <a href={`tel:${phone}`} className="pro-btn">
            <Phone aria-hidden className="size-4" />
            Skambinti meistrui
          </a>
        )}
        <PrintButton label="Išsaugoti PDF" />
      </section>

      <footer className="no-print mt-auto flex items-center justify-between gap-3 pt-6 text-sm text-[var(--pro-muted)]">
        <span>Dokumentas paruoštas per</span>
        <Link
          href="/"
          className="pro-link rounded-lg"
          aria-label="Atvažiuoja.lt"
        >
          <Logo onDark />
        </Link>
      </footer>
    </main>
  );
}
