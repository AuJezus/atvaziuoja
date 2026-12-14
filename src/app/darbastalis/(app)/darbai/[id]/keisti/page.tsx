import { notFound } from "next/navigation";
import { JobForm } from "@/components/pro/job-form";
import { BackLink, FormError, PageHeader } from "@/components/pro/ui";
import { requirePro } from "@/lib/pro/auth";
import { loadClients, loadJob } from "@/lib/pro/data";

export const metadata = { title: "Keisti darbą" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ klaida?: string }>;
};

export default async function ProEditJobPage({ params, searchParams }: Props) {
  const pro = await requirePro();
  const { id } = await params;
  const { klaida } = await searchParams;
  const [row, clients] = await Promise.all([
    loadJob(pro.id, id),
    loadClients(pro.id),
  ]);
  if (!row) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href={`/darbastalis/darbai/${id}`} label="Darbas" />
      <PageHeader title="Keisti darbą" />
      <div className="flex flex-col gap-4">
        <FormError
          show={Boolean(klaida)}
          text="Nepavyko išsaugoti. Patikrinkite darbo pavadinimą ir kainą."
        />
        <JobForm
          clients={clients}
          job={row.job}
          back={`/darbastalis/darbai/${id}/keisti`}
        />
      </div>
    </div>
  );
}
