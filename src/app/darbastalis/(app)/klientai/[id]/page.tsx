import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { Phone, Plus } from "lucide-react";
import { db } from "@/db";
import { proClients } from "@/db/schema";
import {
  BackLink,
  FormError,
  JobCard,
  PageHeader,
  SavedNote,
} from "@/components/pro/ui";
import { saveClientAction } from "@/lib/pro/actions";
import { requirePro } from "@/lib/pro/auth";
import { loadJobs } from "@/lib/pro/data";
import { formatEuro, serverNow } from "@/lib/pro/time";

export const metadata = { title: "Klientas" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ klaida?: string; issaugota?: string }>;
};

export default async function ProClientPage({ params, searchParams }: Props) {
  const pro = await requirePro();
  const { id } = await params;
  const query = await searchParams;
  const [client] = await db
    .select()
    .from(proClients)
    .where(and(eq(proClients.id, id), eq(proClients.proId, pro.id)))
    .limit(1);
  if (!client) notFound();

  const nowMs = serverNow();
  const jobs = (await loadJobs(pro.id)).filter((job) => job.clientId === id);
  const earned = jobs
    .filter((job) => job.status === "done")
    .reduce((sum, job) => sum + (job.price ?? 0), 0);

  return (
    <div className="pro-rise mx-auto max-w-2xl">
      <BackLink href="/darbastalis/klientai" label="Klientai" />
      <PageHeader
        title={client.name}
        subtitle={`Darbų: ${jobs.length} · uždirbta ${formatEuro(earned)}`}
      />

      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          {client.phone && (
            <a
              href={`tel:${client.phone.replace(/\s/g, "")}`}
              className="pro-btn"
            >
              <Phone aria-hidden className="size-4" />
              Skambinti
            </a>
          )}
          <Link
            href={`/darbastalis/darbai/naujas?klientas=${client.id}`}
            className="pro-btn pro-btn-primary"
          >
            <Plus aria-hidden className="size-4" />
            Naujas darbas
          </Link>
        </div>

        {jobs.length > 0 && (
          <section
            aria-labelledby="client-jobs"
            className="flex flex-col gap-3"
          >
            <h2 id="client-jobs" className="pro-eyebrow">
              Darbų istorija
            </h2>
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} nowMs={nowMs} />
            ))}
          </section>
        )}

        <SavedNote show={Boolean(query.issaugota)} />
        <FormError
          show={Boolean(query.klaida)}
          text="Nepavyko išsaugoti. Patikrinkite vardą."
        />
        <form
          action={saveClientAction}
          className="pro-card flex flex-col gap-4"
        >
          <p className="pro-eyebrow">Kliento duomenys</p>
          <input type="hidden" name="id" value={client.id} />
          <div>
            <label className="pro-label" htmlFor="client-name">
              Vardas
            </label>
            <input
              id="client-name"
              name="name"
              required
              minLength={2}
              maxLength={120}
              defaultValue={client.name}
              className="pro-input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="pro-label" htmlFor="client-phone">
                Telefonas
              </label>
              <input
                id="client-phone"
                name="phone"
                type="tel"
                maxLength={30}
                defaultValue={client.phone ?? ""}
                className="pro-input"
              />
            </div>
            <div>
              <label className="pro-label" htmlFor="client-email">
                El. paštas
              </label>
              <input
                id="client-email"
                name="email"
                type="email"
                maxLength={160}
                defaultValue={client.email ?? ""}
                className="pro-input"
              />
            </div>
          </div>
          <div>
            <label className="pro-label" htmlFor="client-address">
              Adresas
            </label>
            <input
              id="client-address"
              name="address"
              maxLength={200}
              defaultValue={client.address ?? ""}
              className="pro-input"
            />
          </div>
          <div>
            <label className="pro-label" htmlFor="client-note">
              Pastabos
            </label>
            <textarea
              id="client-note"
              name="note"
              maxLength={2000}
              defaultValue={client.note ?? ""}
              className="pro-input"
            />
          </div>
          <SubmitButton className="pro-btn">Išsaugoti</SubmitButton>
        </form>
      </div>
    </div>
  );
}
