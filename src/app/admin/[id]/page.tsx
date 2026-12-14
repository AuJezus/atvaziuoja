import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { pros, requests } from "@/db/schema";
import { proAreaLabel, proAvailabilityLabel } from "@/config/pro-options";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  adminConfirmVisitAction,
  adminUpdateStatusAction,
} from "@/lib/actions";
import { getCategory, getProblemLabels } from "@/config/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { attributionLabel, readablePath } from "@/lib/attribution";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

const statusLabels: Record<string, string> = {
  new: "Received",
  reviewing: "Finding pro",
  confirmed: "Confirmed",
  done: "Done",
  cancelled: "Cancelled",
};

type Props = {
  params: Promise<{ id: string }>;
};

export default async function AdminDetailPage({ params }: Props) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  const { id } = await params;
  const [request] = await db
    .select()
    .from(requests)
    .where(eq(requests.id, id))
    .limit(1);

  if (!request) notFound();

  // Signed-up pros who do this trade, shown first; the rest stay pickable
  // because "nezinau" requests and odd jobs do not map to one trade.
  // The pro already on this visit stays listed even if paused since.
  const availablePros = await db
    .select()
    .from(pros)
    .where(
      request.proId
        ? or(
            inArray(pros.status, ["new", "active"]),
            eq(pros.id, request.proId),
          )
        : inArray(pros.status, ["new", "active"]),
    )
    .orderBy(desc(pros.createdAt));
  const matchingPros = availablePros.filter((pro) =>
    pro.trades.includes(request.category),
  );
  const otherPros = availablePros.filter(
    (pro) => !pro.trades.includes(request.category),
  );

  const category = getCategory(request.category);
  const problems = getProblemLabels(request.category, request.problems);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link
        href="/admin"
        className="text-sm text-[var(--ink-muted)] hover:text-[var(--ink)]"
      >
        ← All requests
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="font-heading text-2xl font-semibold">
          {request.publicCode}
        </h1>
        <Badge>{statusLabels[request.status]}</Badge>
      </div>

      <div className="mt-6 space-y-6">
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <h2 className="font-medium">Request</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[var(--ink-muted)]">Service</dt>
              <dd>{category?.label ?? request.category}</dd>
            </div>
            <div>
              <dt className="text-[var(--ink-muted)]">Urgency</dt>
              <dd>{request.urgency}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[var(--ink-muted)]">Problems</dt>
              <dd>{problems.join(", ")}</dd>
            </div>
            {request.description && (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Description</dt>
                <dd>{request.description}</dd>
              </div>
            )}
            <div>
              <dt className="text-[var(--ink-muted)]">Address</dt>
              <dd>
                {request.address}, {request.city}
              </dd>
            </div>
            {request.entranceCode ? (
              <div>
                <dt className="text-[var(--ink-muted)]">Entrance code</dt>
                <dd>{request.entranceCode}</dd>
              </div>
            ) : null}
            {request.entryInstructions ? (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Entry instructions</dt>
                <dd>{request.entryInstructions}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[var(--ink-muted)]">Preferred time</dt>
              <dd>
                {[
                  request.preferredDate,
                  request.preferredTimeWindow === "custom"
                    ? `${request.timeFrom ?? ""}–${request.timeTo ?? ""}`
                    : request.preferredTimeWindow,
                ]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </dd>
            </div>
            {(request.estimatedPriceFrom != null ||
              request.estimatedDurationFrom != null) && (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">
                  Estimate (prediction)
                </dt>
                <dd>
                  {[
                    request.estimatedPriceFrom != null
                      ? `€${request.estimatedPriceFrom}${
                          request.estimatedPriceTo
                            ? `–${request.estimatedPriceTo}`
                            : "+"
                        }`
                      : null,
                    request.estimatedDurationFrom != null
                      ? `~${request.estimatedDurationFrom}${
                          request.estimatedDurationTo
                            ? `–${request.estimatedDurationTo}`
                            : ""
                        } ${request.estimatedDurationUnit ?? "h"}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </dd>
                {request.aiSummaryLt || request.aiSummary ? (
                  <dd className="mt-1 text-[var(--ink-muted)]">
                    AI: {request.aiSummaryLt ?? request.aiSummary}
                  </dd>
                ) : null}
              </div>
            )}
            {request.aiFacts?.length ? (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Interview</dt>
                <dd className="mt-1 grid gap-1">
                  {request.aiFacts.map((fact) => (
                    <div key={fact.key} className="flex flex-wrap gap-x-2">
                      <span className="text-[var(--ink-muted)]">
                        {fact.label}:
                      </span>
                      <span className="font-medium">{fact.value}</span>
                    </div>
                  ))}
                </dd>
              </div>
            ) : null}
            {request.imageUrls?.length ? (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Photos</dt>
                <dd className="mt-2 flex flex-wrap gap-2">
                  {request.imageUrls.map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="block size-16 overflow-hidden rounded-lg border border-[var(--line)]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt=""
                        className="size-full object-cover"
                      />
                    </a>
                  ))}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[var(--ink-muted)]">Name</dt>
              <dd>{request.name}</dd>
            </div>
            <div>
              <dt className="text-[var(--ink-muted)]">Phone</dt>
              <dd>
                <a className="underline" href={`tel:${request.phone}`}>
                  {request.phone}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-[var(--ink-muted)]">Email</dt>
              <dd>
                <a className="underline" href={`mailto:${request.email}`}>
                  {request.email}
                </a>
              </dd>
            </div>
            {request.note && (
              <div className="sm:col-span-2">
                <dt className="text-[var(--ink-muted)]">Note</dt>
                <dd>{request.note}</dd>
              </div>
            )}
            <div>
              <dt className="text-[var(--ink-muted)]">Customer language</dt>
              <dd>{request.locale}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[var(--ink-muted)]">Came from</dt>
              <dd>
                {attributionLabel(request)}
                {request.referrerHost ? ` · via ${request.referrerHost}` : ""}
                {request.landingPath
                  ? ` · landed on ${readablePath(request.landingPath)}`
                  : ""}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-[var(--ink-muted)]">
            Status link:{" "}
            <Link
              className="underline"
              href={`/uzklausa/${request.publicCode}`}
            >
              /uzklausa/{request.publicCode}
            </Link>
          </p>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <h2 className="font-medium">Matching pros</h2>
          {matchingPros.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              No signed-up pro does this trade yet.{" "}
              <Link className="underline" href="/admin/pros">
                See all pros
              </Link>
            </p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {matchingPros.map((pro) => (
                <li key={pro.id}>
                  <Link
                    className="font-medium underline"
                    href={`/admin/pros/${pro.id}`}
                  >
                    {pro.name}
                  </Link>{" "}
                  ·{" "}
                  <a className="underline" href={`tel:${pro.phone}`}>
                    {pro.phone}
                  </a>
                  <div className="text-[var(--ink-muted)]">
                    {pro.areas.map(proAreaLabel).join(", ")}
                  </div>
                  <div className="text-[var(--ink-muted)]">
                    {pro.availability.map(proAvailabilityLabel).join(", ")}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <h2 className="font-medium">Confirm visit</h2>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            The customer will get an SMS and email with the pro and arrival
            window.
          </p>
          <form action={adminConfirmVisitAction} className="mt-4 grid gap-3">
            <input type="hidden" name="id" value={request.id} />
            <div className="space-y-2">
              <Label htmlFor="proId">Signed-up pro</Label>
              <select
                id="proId"
                name="proId"
                defaultValue={request.proId ?? ""}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
              >
                <option value="">— Not in the list (type below) —</option>
                {matchingPros.length > 0 && (
                  <optgroup label="Does this trade">
                    {matchingPros.map((pro) => (
                      <option key={pro.id} value={pro.id}>
                        {pro.name} · {pro.phone}
                      </option>
                    ))}
                  </optgroup>
                )}
                {otherPros.length > 0 && (
                  <optgroup label="Other pros">
                    {otherPros.map((pro) => (
                      <option key={pro.id} value={pro.id}>
                        {pro.name} · {pro.phone}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <p className="text-xs text-[var(--ink-muted)]">
                Picking a pro fills in their name and phone for you.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="meistrasName">Pro name</Label>
                <Input
                  id="meistrasName"
                  name="meistrasName"
                  defaultValue={request.meistrasName ?? ""}
                  placeholder="Tomas"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="meistrasRole">Role</Label>
                <Input
                  id="meistrasRole"
                  name="meistrasRole"
                  defaultValue={request.meistrasRole ?? category?.label ?? ""}
                  placeholder="Electrician"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="arrivalWindow">Arrival window *</Label>
                <Input
                  id="arrivalWindow"
                  name="arrivalWindow"
                  required
                  defaultValue={request.arrivalWindow ?? ""}
                  placeholder="Today 14:00–16:00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="meistrasPhone">Pro phone</Label>
                <Input
                  id="meistrasPhone"
                  name="meistrasPhone"
                  defaultValue={request.meistrasPhone ?? ""}
                  placeholder="+370..."
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="meistrasNote">Note to customer</Label>
              <Textarea
                id="meistrasNote"
                name="meistrasNote"
                rows={2}
                defaultValue={request.meistrasNote ?? ""}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="renotify" />
              Resend notification (if already confirmed)
            </label>
            <Button type="submit" className="rounded-full">
              Confirm and notify customer
            </Button>
          </form>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <h2 className="font-medium">Status</h2>
          <form action={adminUpdateStatusAction} className="mt-4 grid gap-3">
            <input type="hidden" name="id" value={request.id} />
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                name="status"
                defaultValue={request.status}
                className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm"
              >
                {Object.entries(statusLabels).map(([value, label]) => (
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
                defaultValue={request.adminNotes ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cancelReason">Cancel reason</Label>
              <Input
                id="cancelReason"
                name="cancelReason"
                defaultValue={request.cancelReason ?? ""}
                placeholder="If cancelling"
              />
            </div>
            <Button type="submit" variant="outline" className="rounded-full">
              Update status
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
