import { ProLink as Link } from "@/components/pro/link";
import { ChevronRight } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/pro/ui";
import { requirePro } from "@/lib/pro/auth";
import { loadClients, loadJobs } from "@/lib/pro/data";
import { formatEuro } from "@/lib/pro/time";

export const metadata = { title: "Klientai" };

export default async function ProClientsPage() {
  const pro = await requirePro();
  const [clients, jobs] = await Promise.all([
    loadClients(pro.id),
    loadJobs(pro.id),
  ]);

  const stats = new Map<string, { count: number; earned: number }>();
  for (const job of jobs) {
    if (!job.clientId || job.status === "cancelled") continue;
    const entry = stats.get(job.clientId) ?? { count: 0, earned: 0 };
    entry.count += 1;
    if (job.status === "done") entry.earned += job.price ?? 0;
    stats.set(job.clientId, entry);
  }

  return (
    <div className="pro-rise">
      <PageHeader
        title="Klientai"
        subtitle={
          clients.length
            ? `Iš viso klientų: ${clients.length}`
            : "Klientai atsiranda patys, kai įrašote darbą"
        }
      />
      {clients.length ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          {clients.map((client) => {
            const entry = stats.get(client.id);
            return (
              <li key={client.id}>
                <Link
                  href={`/darbastalis/klientai/${client.id}`}
                  className="pro-link pro-card flex items-center gap-3 transition-colors hover:border-[var(--pro-muted)]"
                >
                  <span
                    aria-hidden
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--pro-raised)] font-bold text-[var(--pro-violet)]"
                  >
                    {client.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-bold">
                      {client.name}
                    </span>
                    <span className="block truncate text-sm text-[var(--pro-muted)]">
                      {[client.phone, `darbų: ${entry?.count ?? 0}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  {entry && entry.earned > 0 && (
                    <span className="shrink-0 font-bold">
                      {formatEuro(entry.earned)}
                    </span>
                  )}
                  <ChevronRight
                    aria-hidden
                    className="size-5 shrink-0 text-[var(--pro-muted)]"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          title="Klientų dar nėra"
          text="Įrašydami darbą nurodykite kliento vardą ir telefoną. Kitą kartą jį pasirinksite vienu paspaudimu."
          action={
            <Link
              href="/darbastalis/darbai/naujas"
              className="pro-btn pro-btn-primary"
            >
              Naujas darbas
            </Link>
          }
        />
      )}
    </div>
  );
}
