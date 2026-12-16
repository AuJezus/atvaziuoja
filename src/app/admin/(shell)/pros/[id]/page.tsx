import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";
import { notFound, redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pros, proSessions, requests } from "@/db/schema";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { adminUpdateProAction } from "@/lib/actions";
import {
  proAreaLabel,
  proAvailabilityLabel,
  proTradeLabel,
} from "@/config/pro-options";
import { proStatusLabels } from "@/lib/pro-status";
import { fixerIsOn } from "@/lib/admin-rules";
import { ProLoginLink } from "@/components/admin/pro-login-link";
import { ProWelcomeButton } from "@/components/admin/pro-welcome-button";
import { AdminBackLink, AdminHeader } from "@/components/admin/admin-nav";
import { cn } from "@/lib/utils";

const SECTION = "pro-card md:p-5";
const H2 = "font-heading text-lg font-bold";
const MUTED = "text-[var(--pro-muted)]";

const requestStatusLabels: Record<string, string> = {
  new: "New",
  reviewing: "Finding fixer",
  confirmed: "Confirmed",
  done: "Done",
  cancelled: "Cancelled",
};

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

  const [lastSession] = await db
    .select({ createdAt: proSessions.createdAt })
    .from(proSessions)
    .where(eq(proSessions.proId, pro.id))
    .orderBy(desc(proSessions.createdAt))
    .limit(1);
  const setUp = [
    pro.workHours ? "working hours set" : "no working hours yet",
    pro.seller ? "invoice details filled" : "no invoice details yet",
  ].join(", ");

  const isOn = fixerIsOn(pro.status);
  const upcoming = jobs.filter((job) => job.status === "confirmed");

  return (
    <>
      <AdminBackLink href="/admin/pros" label="Fixers" />
      <AdminHeader
        title={pro.name}
        action={
          <span
            className={cn(
              "pro-pill",
              pro.status === "new" && "pro-pill-lime",
              pro.status === "active" && "pro-pill-violet",
              pro.status === "paused" && "pro-pill-muted",
              pro.status === "rejected" && "pro-pill-danger",
            )}
          >
            {proStatusLabels[pro.status]}
          </span>
        }
      />

      <div className="pro-rise space-y-4">
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${pro.phone}`} className="pro-btn pro-btn-sm">
            Call {pro.name}
          </a>
          {pro.status !== "active" && (
            <form action={adminUpdateProAction}>
              <input type="hidden" name="id" value={pro.id} />
              <input type="hidden" name="status" value="active" />
              <input
                type="hidden"
                name="adminNotes"
                value={pro.adminNotes ?? ""}
              />
              <SubmitButton className="pro-btn pro-btn-sm pro-btn-primary">
                {pro.status === "new" ? "Approve" : "Set active again"}
              </SubmitButton>
            </form>
          )}
        </div>

        <section className={SECTION}>
          <h2 className={H2}>Details</h2>
          <dl className="adm-dl mt-3 grid gap-3 text-sm sm:grid-cols-2">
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
            <div>
              <dt className="text-[var(--ink-muted)]">Language</dt>
              <dd>{pro.locale.toUpperCase()}</dd>
            </div>
            <div>
              <dt className="text-[var(--ink-muted)]">Dashboard</dt>
              <dd>
                {lastSession
                  ? `Last signed in ${lastSession.createdAt.toLocaleDateString(
                      "lt-LT",
                      { timeZone: "Europe/Vilnius" },
                    )}`
                  : "Has not signed in"}
                <span className="block text-[var(--ink-muted)]">{setUp}</span>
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

        <section className={SECTION}>
          <h2 className={H2}>Status</h2>
          <p className={cn("mt-1 text-sm", MUTED)}>
            New and Active fixers are suggested on requests and can use their
            dashboard. Pausing or rejecting signs them out.
          </p>
          {!isOn && upcoming.length > 0 && (
            <p className="adm-note adm-note-warn mt-3">
              Still booked on {upcoming.length} confirmed{" "}
              {upcoming.length === 1 ? "visit" : "visits"} below. Move those to
              another fixer or cancel them.
            </p>
          )}
          <form action={adminUpdateProAction} className="mt-4 grid gap-3">
            <input type="hidden" name="id" value={pro.id} />
            <div>
              <label className="pro-label" htmlFor="status">
                Status
              </label>
              {/* key: React resets the form after the action and would
                  otherwise show the pre-save option. */}
              <select
                key={pro.status}
                id="status"
                name="status"
                defaultValue={pro.status}
                className="pro-input"
              >
                {Object.entries(proStatusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="pro-label" htmlFor="adminNotes">
                Admin notes
              </label>
              <textarea
                key={pro.adminNotes ?? ""}
                id="adminNotes"
                name="adminNotes"
                rows={3}
                defaultValue={pro.adminNotes ?? ""}
                className="pro-input"
              />
            </div>
            <SubmitButton className="pro-btn">Save</SubmitButton>
          </form>
        </section>

        <section className={SECTION}>
          <h2 className={H2}>Dashboard access</h2>
          {isOn ? (
            <>
              <p className={cn("mt-1 text-sm", MUTED)}>
                Fixers sign in at /darbastalis with a link emailed to them. You
                can also create a one-time link here and send it yourself (valid
                7 days).
              </p>
              <ProLoginLink proId={pro.id} />
              {pro.email && <ProWelcomeButton proId={pro.id} />}
            </>
          ) : (
            <p className={cn("mt-1 text-sm", MUTED)}>
              {pro.name} is {pro.status}, so they cannot sign in and no login
              link can be made. Set the status to New or Active to give access
              again.
            </p>
          )}
        </section>

        <section className={SECTION}>
          <h2 className={H2}>Assigned requests</h2>
          {jobs.length === 0 ? (
            <p className={cn("mt-2 text-sm", MUTED)}>None yet.</p>
          ) : (
            <ul className="adm-dl mt-3 space-y-2 text-sm">
              {jobs.map((job) => (
                <li key={job.id}>
                  <Link className="underline" href={`/admin/${job.id}`}>
                    {job.publicCode}
                  </Link>{" "}
                  · {requestStatusLabels[job.status] ?? job.status}
                  {job.arrivalWindow ? ` · ${job.arrivalWindow}` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
