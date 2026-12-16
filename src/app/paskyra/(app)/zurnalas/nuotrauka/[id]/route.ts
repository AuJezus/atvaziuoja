import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { proJournalEntries } from "@/db/schema";
import { canUseDashboard, getCurrentPro } from "@/lib/pro/auth";

/** The photo of an expense document, served only to the pro who added it. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const pro = await getCurrentPro();
  if (!pro || !canUseDashboard(pro)) {
    return new Response("Prisijunkite", { status: 401 });
  }
  const { id } = await params;
  const [row] = await db
    .select({ photo: proJournalEntries.photo })
    .from(proJournalEntries)
    .where(
      and(eq(proJournalEntries.id, id), eq(proJournalEntries.proId, pro.id)),
    )
    .limit(1);
  const match = row?.photo?.match(/^data:image\/jpeg;base64,(.+)$/);
  if (!match) return new Response("Nerasta", { status: 404 });

  return new Response(Buffer.from(match[1], "base64"), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
