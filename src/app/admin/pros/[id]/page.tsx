import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pros, requests } from "@/db/schema";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { adminUpdateProAction } from "@/lib/actions";
import {
  proAreaLabel,
  proAvailabilityLabel,
  proTradeLabel,
} from "@/config/pro-options";
import { proStatusLabels } from "@/lib/pro-status";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ProLoginLink } from "@/components/admin/pro-login-link";
import { AdminNav } from "@/components/admin/admin-nav";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function AdminProDetailPage({ params }: Props) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  const { id } = await params;
  const [pro] = await db.select().from(pros).where(eq(pros.id, id)).limit(1);
  if (!pro) notFound();

  const jobs = await db
    .select({
      id: requests.id,
      publicCode: requests.publicCode,
      status: requests.status,
      arrivalWindow: requests.arrivalWindow,
    })
    .from(requests)
    .where(eq(requests.proId, pro.id))
    .orderBy(desc(requests.createdAt));

  return (
    <>
      <AdminNav active="pros" />
      <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
        <Link
          href="/admin/pros"
          className="inline-flex min-h-11 items-center text-sm text-[var(--ink-muted)] hover:text-[var(--ink)]"
        >
          ← Fixers
        </Link>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-2xl font-semibold">{pro.name}</h1>
          <Badge>{proStatusLabels[pro.status]}</Badge>
        </div>

        <div className="mt-6 space-y-6">
          <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <h2 className="font-medium">Details</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[var(--ink-muted)]">Phone</dt>
                <dd>
                  <a className="underline" href={`tel:${pro.phone}`}>
                    {pro.phone}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-[var(--ink-muted)]">Email</dt>
                <dd>
                  {pro.email ? (
                    <a className="underline" href={`mailto:${pro.email}`}>
                      {pro.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Trades</dt>
                <dd>{pro.trades.map(proTradeLabel).join(", ")}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Areas</dt>
                <dd>{pro.areas.map(proAreaLabel).join(", ")}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Availability</dt>
                <dd>{pro.availability.map(proAvailabilityLabel).join(", ")}</dd>
              </div>
              {pro.note && (
                <div className="sm:col-span-2">
                  <dt className="text-[var(--ink-muted)]">About</dt>
                  <dd className="whitespace-pre-wrap">{pro.note}</dd>
                </div>
              )}
              <div>
                <dt className="text-[var(--ink-muted)]">Language</dt>
                <dd>{pro.locale}</dd>
              </div>
              <div>
                <dt className="text-[var(--ink-muted)]">
                  Signed up · consented to offers
                </dt>
                <dd>
                  {pro.createdAt.toLocaleDateString("lt-LT")} ·{" "}
                  {pro.offersConsentAt.toLocaleDateString("lt-LT")}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <h2 className="font-medium">Status</h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Only New and Active pros are suggested on requests.
            </p>
            <form action={adminUpdateProAction} className="mt-4 grid gap-3">
              <input type="hidden" name="id" value={pro.id} />
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                {/* key: React resets the form after the action and would
                  otherwise show the pre-save option. */}
                <select
                  key={pro.status}
                  id="status"
                  name="status"
                  defaultValue={pro.status}
                  className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
                >
                  {Object.entries(proStatusLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="adminNotes">Admin notes</Label>
                <Textarea
                  id="adminNotes"
                  name="adminNotes"
                  rows={3}
                  defaultValue={pro.adminNotes ?? ""}
                />
              </div>
              <Button type="submit" variant="outline" className="rounded-full">
                Save
              </Button>
            </form>
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <h2 className="font-medium">Dashboard access</h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Pros sign in at /darbastalis with a link emailed to them. You can
              also create a one-time link here and send it yourself (valid 7
              days). Paused and rejected pros cannot sign in.
            </p>
            <ProLoginLink proId={pro.id} />
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
            <h2 className="font-medium">Assigned requests</h2>
            {jobs.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--ink-muted)]">None yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {jobs.map((job) => (
                  <li key={job.id}>
                    <Link className="underline" href={`/admin/${job.id}`}>
                      {job.publicCode}
                    </Link>{" "}
                    · {job.status}
                    {job.arrivalWindow ? ` · ${job.arrivalWindow}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
