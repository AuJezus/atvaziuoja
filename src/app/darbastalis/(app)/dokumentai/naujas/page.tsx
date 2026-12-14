import { ProLink as Link } from "@/components/pro/link";
import type { ProDocumentLine } from "@/db/schema";
import { DocumentForm } from "@/components/pro/document-form";
import { BackLink, FormError, PageHeader } from "@/components/pro/ui";
import { requirePro } from "@/lib/pro/auth";
import { loadClients, loadJob } from "@/lib/pro/data";
import {
  DOCS_PATH,
  docNumber,
  kindFromSlug,
  loadDocument,
  loadDocuments,
  nextNumber,
  slugOfKind,
} from "@/lib/pro/documents";
import { addDays, dayKey, serverNow } from "@/lib/pro/time";

export const metadata = { title: "Naujas dokumentas" };

type Props = {
  searchParams: Promise<{
    tipas?: string;
    darbas?: string;
    klientas?: string;
    is?: string;
    klaida?: string;
  }>;
};

export default async function NewDocumentPage({ searchParams }: Props) {
  const pro = await requirePro();
  const query = await searchParams;
  const requested = kindFromSlug(query.tipas);
  const kind = requested === "quote" ? "quote" : "invoice";
  const title = kind === "quote" ? "Nauja sąmata" : "Nauja sąskaita";

  const params = new URLSearchParams({ tipas: slugOfKind(kind) });
  if (query.darbas) params.set("darbas", query.darbas);
  if (query.klientas) params.set("klientas", query.klientas);
  if (query.is) params.set("is", query.is);
  const back = `${DOCS_PATH}/naujas?${params}`;

  if (!pro.seller) {
    return (
      <div className="pro-rise mx-auto max-w-2xl">
        <BackLink href={DOCS_PATH} label="Sąskaitos" />
        <PageHeader title={title} />
        <section className="pro-card flex flex-col items-start gap-3">
          <p className="font-heading text-xl font-bold">
            Pirmiausia įrašykite savo rekvizitus
          </p>
          <p className="text-[15px] text-[var(--pro-muted)]">
            Vardas, individualios veiklos pažymos numeris ir adresas turi būti
            kiekvienoje sąskaitoje. Įrašysite vieną kartą, toliau jie susidėlios
            patys.
          </p>
          <Link
            href={`/darbastalis/nustatymai?po=${encodeURIComponent(back)}#rekvizitai`}
            className="pro-btn pro-btn-primary"
          >
            Įrašyti rekvizitus
          </Link>
        </section>
      </div>
    );
  }

  const [clients, source, jobRow, history, upcoming] = await Promise.all([
    loadClients(pro.id),
    query.is ? loadDocument(pro.id, query.is) : null,
    query.darbas ? loadJob(pro.id, query.darbas) : null,
    loadDocuments(pro.id),
    nextNumber(pro, kind),
  ]);

  // Most recent price wins for each item name the pro has used before.
  const seen = new Map<string, ProDocumentLine>();
  for (const doc of history) {
    for (const line of doc.lines) {
      if (!seen.has(line.name)) seen.set(line.name, line);
    }
  }

  const today = dayKey(serverNow());
  const client =
    clients.find((item) => item.id === query.klientas) ??
    jobRow?.client ??
    null;
  const job = jobRow?.job;

  const initial = source
    ? {
        clientId: source.clientId ?? "",
        buyerName: source.buyer.name,
        buyerCode: source.buyer.code ?? "",
        buyerAddress: source.buyer.address ?? "",
        note: source.note ?? "",
        lines: source.lines,
      }
    : {
        clientId: client?.id ?? "",
        buyerName: client?.name ?? "",
        buyerCode: "",
        buyerAddress: client?.address ?? job?.address ?? "",
        note: "",
        lines:
          job && job.price !== null
            ? [{ name: job.title, unit: "vnt.", qty: 1, price: job.price }]
            : job
              ? [{ name: job.title, unit: "vnt.", qty: 1, price: 0 }]
              : [],
      };

  return (
    <div className="pro-rise mx-auto max-w-2xl">
      <BackLink
        href={`${DOCS_PATH}?tipas=${slugOfKind(kind)}`}
        label="Sąskaitos"
      />
      <PageHeader
        title={title}
        subtitle={`Numeris bus ${docNumber(upcoming)}${
          source?.kind === "quote" && kind === "invoice"
            ? ` · pagal sąmatą ${docNumber(source)}`
            : ""
        }`}
      />
      <div className="flex flex-col gap-4">
        <FormError
          show={Boolean(query.klaida)}
          text="Nepavyko išsaugoti. Patikrinkite pirkėjo vardą, eilutes ir datas."
        />
        <DocumentForm
          key={back}
          kind={kind}
          clients={clients.map(({ id, name, address }) => ({
            id,
            name,
            address,
          }))}
          suggestions={[...seen.values()].slice(0, 200)}
          initial={initial}
          issueDate={today}
          dueDate={addDays(today, kind === "quote" ? 14 : 7)}
          jobId={job?.id ?? source?.jobId ?? undefined}
          parentId={
            source?.kind === "quote" && kind === "invoice"
              ? source.id
              : undefined
          }
          back={back}
        />
      </div>
    </div>
  );
}
