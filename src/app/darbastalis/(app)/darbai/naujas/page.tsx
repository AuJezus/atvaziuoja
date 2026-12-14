import { JobForm } from "@/components/pro/job-form";
import { BackLink, FormError, PageHeader } from "@/components/pro/ui";
import { requirePro } from "@/lib/pro/auth";
import { loadClients } from "@/lib/pro/data";
import { isDayKey, isTimeValue } from "@/lib/pro/time";

export const metadata = { title: "Naujas darbas" };

type Props = {
  searchParams: Promise<{
    d?: string;
    t?: string;
    klientas?: string;
    klaida?: string;
  }>;
};

export default async function ProNewJobPage({ searchParams }: Props) {
  const pro = await requirePro();
  const params = await searchParams;
  const clients = await loadClients(pro.id);

  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href="/darbastalis/darbai" label="Darbai" />
      <PageHeader title="Naujas darbas" />
      <div className="flex flex-col gap-4">
        <FormError
          show={Boolean(params.klaida)}
          text="Nepavyko išsaugoti. Patikrinkite darbo pavadinimą ir kainą."
        />
        <JobForm
          clients={clients}
          day={isDayKey(params.d) ? params.d : undefined}
          time={isTimeValue(params.t) ? params.t : undefined}
          clientId={params.klientas}
          back="/darbastalis/darbai/naujas"
        />
      </div>
    </div>
  );
}
