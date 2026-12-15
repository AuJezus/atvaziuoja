import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import {
  Banknote,
  Check,
  FileText,
  Landmark,
  MessageSquare,
} from "lucide-react";
import { db } from "@/db";
import { proClients } from "@/db/schema";
import { DocumentSheet, payTarget } from "@/components/pro/document-sheet";
import { CopyLinkButton, PrintButton } from "@/components/pro/document-tools";
import { DocStatePill } from "@/components/pro/document-ui";
import { BackLink, FormError } from "@/components/pro/ui";
import { requirePro } from "@/lib/pro/auth";
import {
  markPaidAction,
  markUnpaidAction,
  voidDocumentAction,
} from "@/lib/pro/document-actions";
import {
  DOCS_PATH,
  KIND_TITLE,
  docNumber,
  docState,
  loadChildren,
  loadDocument,
  slugOfKind,
} from "@/lib/pro/documents";
import { formatMoney, roundCash } from "@/lib/pro/money";
import { dayKey, serverNow } from "@/lib/pro/time";
import { SITE_URL } from "@/lib/seo";

export const metadata = { title: "Dokumentas" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ klaida?: string; sukurta?: string }>;
};

export default async function ProDocumentPage({ params, searchParams }: Props) {
  const pro = await requirePro();
  const { id } = await params;
  const query = await searchParams;
  const doc = await loadDocument(pro.id, id);
  if (!doc) notFound();

  const [children, parent, clientRows] = await Promise.all([
    loadChildren(pro.id, doc.id),
    doc.parentId ? loadDocument(pro.id, doc.parentId) : null,
    doc.clientId
      ? db
          .select({ phone: proClients.phone })
          .from(proClients)
          .where(
            and(eq(proClients.id, doc.clientId), eq(proClients.proId, pro.id)),
          )
          .limit(1)
      : [],
  ]);

  const today = dayKey(serverNow());
  const state = docState(doc, today);
  const live = doc.status === "issued";
  const link = `${SITE_URL}/d/${doc.publicToken}`;
  const phone = clientRows[0]?.phone?.replace(/\s/g, "");
  const firstName = doc.seller.legalName.split(" ")[0];
  const smsText =
    doc.kind === "quote"
      ? `Sveiki, čia ${firstName}. Siunčiu sąmatą: ${link}`
      : doc.kind === "invoice"
        ? `Sveiki, čia ${firstName}. Siunčiu sąskaitą: ${link}`
        : `Sveiki, čia ${firstName}. Siunčiu pinigų priėmimo kvitą: ${link}`;
  const receipt = children.find(
    (child) => child.kind === "receipt" && child.status === "issued",
  );
  const invoices = children.filter((child) => child.kind === "invoice");
  const cashTotal = roundCash(doc.total);
  const payTo = payTarget(doc, pro.seller);

  return (
    <div className="pro-rise mx-auto flex max-w-3xl flex-col gap-4">
      <div className="no-print">
        <BackLink
          href={`${DOCS_PATH}?tipas=${slugOfKind(doc.kind)}`}
          label="Sąskaitos"
        />
        <div className="flex flex-wrap items-center gap-2">
          <DocStatePill state={state} />
          {doc.paidDate && (
            <span className="pro-pill pro-pill-muted">
              {doc.paidMethod === "cash" ? "Grynaisiais" : "Pavedimu"} ·{" "}
              {doc.paidDate}
            </span>
          )}
        </div>
        <h1 className="font-heading mt-2 text-[28px] leading-tight font-bold tracking-[-0.02em] md:text-4xl">
          {KIND_TITLE[doc.kind]} {docNumber(doc)}
        </h1>
        <p className="mt-1 text-base text-[var(--pro-muted)]">
          {doc.buyer.name} · {formatMoney(doc.total)}
        </p>
      </div>

      {query.sukurta && live && (
        <p
          role="status"
          className="no-print rounded-2xl bg-[var(--pro-raised)] px-4 py-3 text-sm font-semibold text-[var(--pro-lime)]"
        >
          Paruošta. Nusiųskite klientui nuorodą arba atsispausdinkite.
        </p>
      )}
      <FormError
        show={Boolean(query.klaida)}
        text="Patikrinkite apmokėjimo datą: ji negali būti ankstesnė už sąskaitos datą ar vėlesnė už šiandieną."
      />

      {live && (
        <section className="no-print grid grid-cols-2 gap-3 sm:grid-cols-3">
          <a
            href={`sms:${phone ?? ""}?&body=${encodeURIComponent(smsText)}`}
            className="pro-btn pro-btn-primary col-span-2 sm:col-span-1"
          >
            <MessageSquare aria-hidden className="size-4" />
            Siųsti SMS
          </a>
          <CopyLinkButton url={link} />
          <PrintButton />
        </section>
      )}

      {doc.kind === "invoice" && live && !doc.paidDate && (
        <section className="no-print rounded-3xl bg-[var(--pro-lime)] p-5 text-[var(--pro-lime-ink)]">
          <form action={markPaidAction} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={doc.id} />
            <label htmlFor="paid-date" className="text-sm font-bold">
              Klientas sumokėjo? Kada
            </label>
            <input
              id="paid-date"
              name="date"
              type="date"
              required
              defaultValue={today}
              min={doc.issueDate}
              max={today}
              className="min-h-12 w-full rounded-2xl border-2 border-[var(--pro-lime-ink)] bg-transparent px-4 text-base font-bold text-[var(--pro-lime-ink)]"
              style={{ colorScheme: "light" }}
            />
            <div className="grid grid-cols-2 gap-3">
              <SubmitButton
                name="method"
                value="cash"
                className="pro-link inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[var(--pro-lime-ink)] px-3 text-[15px] font-bold text-[var(--pro-lime)]"
              >
                <Banknote aria-hidden className="size-5" />
                Grynaisiais
              </SubmitButton>
              <SubmitButton
                name="method"
                value="transfer"
                className="pro-link inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[var(--pro-lime-ink)] px-3 text-[15px] font-bold text-[var(--pro-lime)]"
              >
                <Landmark aria-hidden className="size-5" />
                Pavedimu
              </SubmitButton>
            </div>
            <p className="text-sm font-medium">
              Grynaisiais: iš karto sukursime pinigų priėmimo kvitą
              {cashTotal !== doc.total
                ? `, suma apvalinama iki ${formatMoney(cashTotal)}.`
                : "."}
            </p>
          </form>
        </section>
      )}

      {(receipt || parent || invoices.length > 0) && (
        <section className="no-print pro-card flex flex-col gap-2">
          <p className="pro-eyebrow">Susiję dokumentai</p>
          {[parent, ...invoices, receipt]
            .filter((item) => item != null)
            .map((item) => (
              <Link
                key={item.id}
                href={`${DOCS_PATH}/${item.id}`}
                className="pro-link flex min-h-11 items-center gap-2 rounded-lg text-[15px] font-bold underline-offset-4 hover:underline"
              >
                <FileText
                  aria-hidden
                  className="size-4 text-[var(--pro-muted)]"
                />
                {KIND_TITLE[item.kind]} {docNumber(item)}
                {item.status === "void" ? " (anuliuota)" : ""}
              </Link>
            ))}
        </section>
      )}

      {doc.kind === "quote" && live && (
        <section className="no-print pro-card flex flex-col gap-3">
          {doc.acceptedAt ? (
            <p className="flex items-center gap-2 text-[15px] font-bold text-[var(--pro-lime)]">
              <Check aria-hidden className="size-5" />
              Klientas sutiko {dayKey(doc.acceptedAt.getTime())}
            </p>
          ) : (
            <p className="text-sm text-[var(--pro-muted)]">
              Klientas nuorodoje mato sąmatą ir mygtuką „Sutinku“.
            </p>
          )}
          <Link
            href={`${DOCS_PATH}/naujas?tipas=saskaita&is=${doc.id}`}
            className="pro-btn pro-btn-primary"
          >
            Išrašyti sąskaitą pagal sąmatą
          </Link>
        </section>
      )}

      {doc.kind === "invoice" && live && !doc.paidDate && !payTo && (
        <p className="no-print pro-card text-sm">
          <span className="font-bold">Klientas nemato, kur mokėti.</span>{" "}
          Sąskaitoje nėra jūsų banko sąskaitos.{" "}
          <Link
            href="/darbastalis/nustatymai#rekvizitai"
            className="pro-link font-bold text-[var(--pro-lime)] underline"
          >
            Pridėti banko sąskaitą
          </Link>
          : ji atsiras ir šioje sąskaitoje.
        </p>
      )}

      <DocumentSheet
        doc={doc}
        invoice={doc.kind === "receipt" ? parent : null}
        payTo={payTo}
      />

      <p className="no-print text-sm break-all text-[var(--pro-muted)]">
        Nuoroda klientui: {link}
      </p>

      {doc.kind !== "receipt" && (
        <section className="no-print grid grid-cols-2 gap-3">
          <Link
            href={`${DOCS_PATH}/naujas?tipas=${slugOfKind(doc.kind)}&is=${doc.id}`}
            className="pro-btn"
          >
            Sukurti panašią
          </Link>
          {live && doc.paidDate ? (
            <form action={markUnpaidAction} className="contents">
              <input type="hidden" name="id" value={doc.id} />
              <SubmitButton className="pro-btn pro-btn-danger">
                Atšaukti apmokėjimą
              </SubmitButton>
            </form>
          ) : live ? (
            <form action={voidDocumentAction} className="contents">
              <input type="hidden" name="id" value={doc.id} />
              <SubmitButton className="pro-btn pro-btn-danger">
                Anuliuoti
              </SubmitButton>
            </form>
          ) : null}
        </section>
      )}
      {doc.kind === "invoice" && live && (
        <p className="no-print text-sm text-[var(--pro-muted)]">
          Suklydote? Sąskaitą anuliuokite ir išrašykite naują su „Sukurti
          panašią“. Anuliuota sąskaita lieka sąraše, jos numeris nenaudojamas
          antrą kartą.
        </p>
      )}
    </div>
  );
}
