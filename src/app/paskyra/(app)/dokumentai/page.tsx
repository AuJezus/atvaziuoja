import { ProLink as Link } from "@/components/pro/link";
import { ChevronRight, Plus } from "lucide-react";
import type { ProDocument } from "@/db/schema";
import { DocStatePill } from "@/components/pro/document-ui";
import { EmptyState, PageHeader } from "@/components/pro/ui";
import { requirePro } from "@/lib/pro/auth";
import {
  DOCS_PATH,
  docNumber,
  docState,
  isUnpaid,
  kindFromSlug,
  loadDocuments,
  slugOfKind,
} from "@/lib/pro/documents";
import { formatMoney } from "@/lib/pro/money";
import { dayKey, serverNow } from "@/lib/pro/time";
import { cn } from "@/lib/utils";

export const metadata = { title: "Sąskaitos" };

type Props = { searchParams: Promise<{ tipas?: string }> };

const TABS = [
  { slug: "saskaita", label: "Sąskaitos" },
  { slug: "samata", label: "Sąmatos" },
  { slug: "kvitas", label: "Kvitai" },
] as const;

function DocRow({ doc, today }: { doc: ProDocument; today: string }) {
  return (
    <Link
      href={`${DOCS_PATH}/${doc.id}`}
      className={cn(
        "pro-link pro-card flex items-center gap-3 transition-colors hover:border-[var(--pro-muted)]",
        doc.status === "void" && "opacity-60",
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-heading text-lg font-bold">
            {docNumber(doc)}
          </span>
          {doc.kind !== "receipt" && (
            <DocStatePill state={docState(doc, today)} />
          )}
          {doc.kind === "receipt" && doc.status === "void" && (
            <DocStatePill state="void" />
          )}
        </div>
        <p className="mt-1 truncate text-base font-bold">{doc.buyer.name}</p>
        <p className="mt-0.5 truncate text-sm text-[var(--pro-muted)]">
          {doc.issueDate}
          {doc.lines[0] ? ` · ${doc.lines[0].name}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <span className="text-base font-bold">{formatMoney(doc.total)}</span>
        <ChevronRight aria-hidden className="size-5 text-[var(--pro-muted)]" />
      </div>
    </Link>
  );
}

export default async function ProDocumentsPage({ searchParams }: Props) {
  const pro = await requirePro();
  const { tipas } = await searchParams;
  const kind = kindFromSlug(tipas);
  const today = dayKey(serverNow());
  const all = await loadDocuments(pro.id);
  const docs = all.filter((doc) => doc.kind === kind);
  const unpaid = all.filter(isUnpaid);
  const unpaidTotal = unpaid.reduce((sum, doc) => sum + doc.total, 0);
  const overdue = unpaid.filter(
    (doc) => docState(doc, today) === "overdue",
  ).length;
  const newKind = kind === "quote" ? "samata" : "saskaita";

  return (
    <div className="pro-rise mx-auto max-w-3xl">
      <PageHeader
        title="Sąskaitos"
        subtitle="Sąmatos, sąskaitos faktūros ir pinigų priėmimo kvitai."
        action={
          <Link
            href={`${DOCS_PATH}/naujas?tipas=${newKind}`}
            className="pro-btn pro-btn-primary"
          >
            <Plus aria-hidden className="size-5" />
            {kind === "quote" ? "Nauja sąmata" : "Nauja sąskaita"}
          </Link>
        }
      />

      <div className="flex flex-col gap-4">
        {unpaid.length > 0 && (
          <section className="pro-card">
            <p className="pro-eyebrow">Laukia apmokėjimo</p>
            <p className="font-heading mt-1 text-4xl font-bold">
              {formatMoney(unpaidTotal)}
            </p>
            <p className="mt-1 text-sm text-[var(--pro-muted)]">
              Neapmokėtų sąskaitų: {unpaid.length}
              {overdue > 0 ? ` · vėluoja: ${overdue}` : ""}
            </p>
          </section>
        )}

        <nav aria-label="Dokumentų tipas" className="grid grid-cols-3 gap-2">
          {TABS.map((tab) => {
            const active = slugOfKind(kind) === tab.slug;
            return (
              <Link
                key={tab.slug}
                href={`${DOCS_PATH}?tipas=${tab.slug}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "pro-btn pro-btn-sm",
                  active && "pro-btn-primary",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {docs.length === 0 ? (
          kind === "receipt" ? (
            <EmptyState
              title="Kvitų dar nėra"
              text="Kvitas sukuriamas pats, kai sąskaitą pažymite apmokėta grynaisiais."
            />
          ) : (
            <EmptyState
              title={kind === "quote" ? "Sąmatų dar nėra" : "Sąskaitų dar nėra"}
              text={
                kind === "quote"
                  ? "Nusiųskite klientui kainą nuoroda. Jis galės sutikti vienu paspaudimu."
                  : "Sąskaita išrašoma per minutę: numeris, suma žodžiu ir rekvizitai susidėlioja patys."
              }
              action={
                <Link
                  href={`${DOCS_PATH}/naujas?tipas=${newKind}`}
                  className="pro-btn pro-btn-primary"
                >
                  <Plus aria-hidden className="size-4" />
                  {kind === "quote" ? "Nauja sąmata" : "Nauja sąskaita"}
                </Link>
              }
            />
          )
        ) : (
          <div className="flex flex-col gap-3">
            {docs.map((doc) => (
              <DocRow key={doc.id} doc={doc} today={today} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
