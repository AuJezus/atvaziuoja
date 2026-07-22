import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { requests } from "@/db/schema";
import {
  getCategory,
  getProblemLabels,
  statusLabels,
  timeWindows,
  urgencyOptions,
} from "@/config/catalog";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { CancelForm } from "@/components/status/cancel-form";
import { Badge } from "@/components/ui/badge";

type Props = {
  params: Promise<{ code: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Užklausos būsena",
    description: "Peržiūrėkite savo Atvažiuoja.lt užklausos būseną.",
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
        noimageindex: true,
      },
    },
  };
}

export default async function StatusPage({ params }: Props) {
  const { code } = await params;
  const [request] = await db
    .select()
    .from(requests)
    .where(eq(requests.publicCode, code))
    .limit(1);

  if (!request) notFound();

  const category = getCategory(request.category);
  const problems = getProblemLabels(request.category, request.problems);
  const urgency =
    urgencyOptions.find((u) => u.id === request.urgency)?.label ??
    request.urgency;
  const timeWindow =
    timeWindows.find((t) => t.id === request.preferredTimeWindow)?.label ??
    request.preferredTimeWindow;
  const canCancel =
    request.status !== "cancelled" && request.status !== "done";

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
        <PageEnter>
        <p className="text-sm font-medium uppercase tracking-[0.14em] text-[var(--pine)]">
          Užklausos statusas
        </p>
        <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[var(--ink)]">
          {statusLabels[request.status] ?? request.status}
        </h1>
        <p className="mt-2 text-[var(--ink-muted)]">
          Kodas <span className="font-medium text-[var(--ink)]">{request.publicCode}</span>
        </p>

        <div className="mt-8 space-y-4">
          {request.status === "confirmed" && (
            <div className="rounded-3xl border border-[var(--pine)]/30 bg-[var(--pine-soft)] p-5 sm:p-6">
              <p className="text-sm font-medium text-[var(--pine)]">
                Vizitas patvirtintas
              </p>
              <p className="mt-2 font-heading text-xl font-semibold text-[var(--ink)]">
                {request.meistrasRole || category?.label} {request.meistrasName}
              </p>
              <p className="mt-1 text-[var(--ink)]">
                Atvyks: <strong>{request.arrivalWindow}</strong>
              </p>
              {request.meistrasPhone && (
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  Tel.: {request.meistrasPhone}
                </p>
              )}
              {request.meistrasNote && (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">
                  {request.meistrasNote}
                </p>
              )}
            </div>
          )}

          {(request.status === "new" || request.status === "reviewing") && (
            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <p className="text-[var(--ink)]">
                Užklausa priimta. Ieškome tinkamo meistro Vilniuje ir greitai
                pranešime SMS bei el. paštu.
              </p>
              <p className="mt-2 text-sm text-[var(--ink-muted)]">
                Įprastai susisiekiame per 30–60 minučių darbo metu.
              </p>
            </div>
          )}

          {request.status === "cancelled" && (
            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <p className="text-[var(--ink)]">Ši užklausa atšaukta.</p>
              {request.cancelReason && (
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  Priežastis: {request.cancelReason}
                </p>
              )}
            </div>
          )}

          <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{category?.label ?? request.category}</Badge>
              <Badge variant="outline">{urgency}</Badge>
            </div>
            <ul className="mt-4 space-y-1 text-sm text-[var(--ink)]">
              {problems.map((p) => (
                <li key={p}>• {p}</li>
              ))}
            </ul>
            {request.description && (
              <p className="mt-3 text-sm text-[var(--ink-muted)]">
                {request.description}
              </p>
            )}
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[var(--ink-muted)]">Adresas</dt>
                <dd className="font-medium">
                  {request.address}, {request.city}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--ink-muted)]">Pageidaujamas laikas</dt>
                <dd className="font-medium">
                  {[request.preferredDate, timeWindow].filter(Boolean).join(" · ") ||
                    "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--ink-muted)]">Kontaktas</dt>
                <dd className="font-medium">{request.name}</dd>
              </div>
              <div>
                <dt className="text-[var(--ink-muted)]">Telefonas</dt>
                <dd className="font-medium">{request.phone}</dd>
              </div>
              {request.note && (
                <div className="sm:col-span-2">
                  <dt className="text-[var(--ink-muted)]">Pastaba</dt>
                  <dd className="font-medium">{request.note}</dd>
                </div>
              )}
            </dl>
          </div>

          {canCancel && (
            <div className="pt-2">
              {request.status === "confirmed" && (
                <p className="mb-3 text-sm text-[var(--ink-muted)]">
                  Jei vizitas jau arti, parašykite mums kuo greičiau — meistras
                  gali būti pakeliui.
                </p>
              )}
              <CancelForm publicCode={request.publicCode} />
            </div>
          )}
        </div>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
