import { ProLink as Link } from "@/components/pro/link";
import { Plus } from "lucide-react";
import { EmptyState, JobCard, PageHeader } from "@/components/pro/ui";
import { requirePro } from "@/lib/pro/auth";
import { loadJobs } from "@/lib/pro/data";
import { formatEuro, serverNow } from "@/lib/pro/time";
import { cn } from "@/lib/utils";

export const metadata = { title: "Darbai" };

const TABS = [
  { id: "busimi", label: "Būsimi" },
  { id: "atlikti", label: "Atlikti" },
  { id: "atsaukti", label: "Atšaukti" },
] as const;
type TabId = (typeof TABS)[number]["id"];

type Props = { searchParams: Promise<{ rodyti?: string }> };

export default async function ProJobsPage({ searchParams }: Props) {
  const pro = await requirePro();
  const { rodyti } = await searchParams;
  const tab: TabId = TABS.some((item) => item.id === rodyti)
    ? (rodyti as TabId)
    : "busimi";
  const nowMs = serverNow();
  const jobs = await loadJobs(pro.id);

  const lists: Record<TabId, typeof jobs> = {
    // Soonest first; jobs without a time go to the end.
    busimi: jobs
      .filter((job) => job.status === "scheduled")
      .sort(
        (a, b) =>
          (a.startsAt?.getTime() ?? Infinity) -
          (b.startsAt?.getTime() ?? Infinity),
      ),
    atlikti: jobs
      .filter((job) => job.status === "done")
      .sort((a, b) => (b.doneAt?.getTime() ?? 0) - (a.doneAt?.getTime() ?? 0)),
    atsaukti: jobs.filter((job) => job.status === "cancelled"),
  };
  const shown = lists[tab];
  const doneTotal = lists.atlikti.reduce(
    (sum, job) => sum + (job.price ?? 0),
    0,
  );

  return (
    <div className="pro-rise">
      <PageHeader
        title="Darbai"
        subtitle={
          tab === "atlikti"
            ? `Atlikta darbų: ${shown.length} · uždirbta ${formatEuro(doneTotal)}`
            : `Suplanuota darbų: ${lists.busimi.length}`
        }
        action={
          <Link
            href="/darbastalis/darbai/naujas"
            className="pro-btn pro-btn-primary"
          >
            <Plus aria-hidden className="size-5" />
            Naujas darbas
          </Link>
        }
      />

      <nav aria-label="Darbų filtras" className="mb-4 flex gap-2">
        {TABS.map((item) => (
          <Link
            key={item.id}
            href={`/darbastalis/darbai?rodyti=${item.id}`}
            aria-current={item.id === tab ? "page" : undefined}
            className={cn(
              "pro-btn pro-btn-sm",
              item.id === tab && "pro-btn-primary",
            )}
          >
            {item.label}
            <span className="opacity-70">{lists[item.id].length}</span>
          </Link>
        ))}
      </nav>

      {shown.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.map((job) => (
            <JobCard key={job.id} job={job} nowMs={nowMs} />
          ))}
        </div>
      ) : (
        <EmptyState
          title={
            tab === "busimi"
              ? "Suplanuotų darbų nėra"
              : tab === "atlikti"
                ? "Atliktų darbų dar nėra"
                : "Atšauktų darbų nėra"
          }
          text={
            tab === "busimi"
              ? "Įrašykite darbą ir jis atsiras kalendoriuje."
              : "Kai pažymėsite darbą atliktu, jis atsiras čia ir pajamose."
          }
        />
      )}
    </div>
  );
}
