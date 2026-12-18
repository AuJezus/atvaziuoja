import { redirect } from "next/navigation";
import { ProLink as Link } from "@/components/pro/link";
import { AdminHeader } from "@/components/admin/admin-nav";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  loadPriceData,
  type PriceGroup,
  type PriceRange,
} from "@/lib/closeout/prices";
import { cn } from "@/lib/utils";

// Read the session cookie and the tables at request time.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Prices",
};

const euro = (value: number | null) =>
  value == null
    ? "–"
    : `${value.toLocaleString("lt-LT", { maximumFractionDigits: 2 })} €`;

const euroRange = (range: PriceRange | null) =>
  !range
    ? "–"
    : range.from === range.to
      ? euro(range.from)
      : `${range.from.toLocaleString("lt-LT")}–${euro(range.to)}`;

function finalRange(group: PriceGroup) {
  if (group.finalMedian == null) return "–";
  if (group.finalMin === group.finalMax) return euro(group.finalMedian);
  return `${euro(group.finalMedian)} (${group.finalMin}–${group.finalMax})`;
}

function versusEstimate(group: PriceGroup) {
  const compared =
    group.belowEstimate + group.insideEstimate + group.aboveEstimate;
  if (compared === 0) return "–";
  return [
    group.insideEstimate && `${group.insideEstimate} inside`,
    group.aboveEstimate && `${group.aboveEstimate} above`,
    group.belowEstimate && `${group.belowEstimate} below`,
  ]
    .filter(Boolean)
    .join(", ");
}

const th = "px-3 py-2 text-left text-xs font-semibold whitespace-nowrap";
const td = "px-3 py-2 align-top whitespace-nowrap";

export default async function AdminPricesPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  const { rows, groups, all } = await loadPriceData();

  return (
    <>
      <AdminHeader
        title="Prices"
        subtitle={`${all.jobs} booked jobs, ${all.withFinalPrice} with a final price`}
      />

      {rows.length === 0 ? (
        <div className="pro-card border-dashed py-8 text-[var(--pro-muted)]">
          No booked jobs yet. A job appears here when a customer accepts a
          fixer&apos;s quote, and gets its final price when the fixer marks it
          done or invoices it.
        </div>
      ) : (
        <>
          <section aria-labelledby="types-heading" className="pro-card mb-4">
            <h2 id="types-heading" className="font-bold">
              By job type
            </h2>
            <p className="text-sm text-[var(--pro-muted)]">
              Final price is what the customer paid: the middle value, then the
              lowest and highest. The estimate is what the site showed before
              the request was sent.
            </p>
            <div className="-mx-3 mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-[var(--pro-muted)]">
                  <tr>
                    <th className={th}>Job</th>
                    <th className={th}>Jobs</th>
                    <th className={th}>Final price</th>
                    <th className={th}>Fixer quote</th>
                    <th className={th}>Site estimate</th>
                    <th className={th}>Final vs estimate</th>
                    <th className={th}>Rough hours</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group) => {
                    const trade = group.problemIds.length === 0;
                    return (
                      <tr
                        key={`${group.category}:${group.problemIds.join("+")}`}
                        className={cn(
                          "border-t border-[var(--pro-line)]",
                          trade && "font-bold",
                        )}
                      >
                        <td className={cn(td, "whitespace-normal")}>
                          {trade ? (
                            group.service
                          ) : (
                            <span className="pl-3">{group.job}</span>
                          )}
                        </td>
                        <td className={td}>
                          {group.jobs}
                          {group.withFinalPrice < group.jobs && (
                            <span className="font-normal text-[var(--pro-muted)]">
                              {" "}
                              ({group.withFinalPrice} done)
                            </span>
                          )}
                        </td>
                        <td className={td}>{finalRange(group)}</td>
                        <td className={td}>{euro(group.quoteMedian)}</td>
                        <td className={td}>{euro(group.estimateMedian)}</td>
                        <td className={td}>{versusEstimate(group)}</td>
                        <td className={td}>
                          {group.roughHoursMedian == null
                            ? "–"
                            : `~${group.roughHoursMedian} h`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-[var(--pro-muted)]">
              Rough hours are a guess: from the agreed arrival time to the
              moment the fixer marked the job done, only when that was the same
              day. Fixers are not asked how long a job took.
            </p>
          </section>

          <section aria-labelledby="jobs-heading" className="pro-card">
            <h2 id="jobs-heading" className="font-bold">
              Every job
            </h2>
            <div className="-mx-3 mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-[var(--pro-muted)]">
                  <tr>
                    <th className={th}>Request</th>
                    <th className={th}>Job</th>
                    <th className={th}>Site estimate</th>
                    <th className={th}>Fixer quote</th>
                    <th className={th}>Final price</th>
                    <th className={th}>Fixer</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.requestId}
                      className="border-t border-[var(--pro-line)]"
                    >
                      <td className={td}>
                        <Link
                          className="pro-link underline"
                          href={`/admin/${row.requestId}`}
                        >
                          {row.code}
                        </Link>
                      </td>
                      <td className={cn(td, "whitespace-normal")}>
                        {row.service}
                        {row.problems.length > 0 && (
                          <span className="text-[var(--pro-muted)]">
                            {": "}
                            {row.problems.join(", ")}
                          </span>
                        )}
                      </td>
                      <td className={td}>{euroRange(row.estimate)}</td>
                      <td className={td}>{row.quoteText ?? "–"}</td>
                      <td className={cn(td, "font-bold")}>
                        {row.finalPrice != null ? (
                          euro(row.finalPrice)
                        ) : (
                          <span className="font-normal text-[var(--pro-muted)]">
                            not done yet
                          </span>
                        )}
                      </td>
                      <td className={td}>{row.fixer ?? "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
