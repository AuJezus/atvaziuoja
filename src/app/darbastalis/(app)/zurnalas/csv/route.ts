import { canUseDashboard, getCurrentPro } from "@/lib/pro/auth";
import { journalCsv, loadJournal } from "@/lib/pro/journal";
import { trackPro } from "@/lib/server-analytics";

/** The year's journal as a CSV file that opens in Excel. */
export async function GET(request: Request) {
  const pro = await getCurrentPro();
  if (!pro || !canUseDashboard(pro)) {
    return new Response("Prisijunkite", { status: 401 });
  }
  const year = new URL(request.url).searchParams.get("m") ?? "";
  if (!/^20\d{2}$/.test(year))
    return new Response("Blogi metai", { status: 400 });

  const rows = await loadJournal(pro.id, `${year}-01-01`, `${year}-12-31`);
  trackPro(pro, "pro_journal_exported", { rows: rows.length });
  return new Response(journalCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pajamu-islaidu-zurnalas-${year}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
