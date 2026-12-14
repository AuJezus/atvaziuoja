import type { DocState } from "@/lib/pro/documents";
import { cn } from "@/lib/utils";

const STATE_LABEL: Record<DocState, string> = {
  void: "Anuliuota",
  paid: "Apmokėta",
  overdue: "Vėluoja",
  unpaid: "Laukia apmokėjimo",
  accepted: "Klientas sutiko",
  sent: "Laukia atsakymo",
};

export function DocStatePill({ state }: { state: DocState }) {
  return (
    <span
      className={cn(
        "pro-pill",
        state === "paid" || state === "accepted" ? "pro-pill-lime" : "",
        state === "void" || state === "sent" ? "pro-pill-muted" : "",
        state === "unpaid" ? "pro-pill-violet" : "",
      )}
      style={
        state === "overdue"
          ? { background: "var(--pro-danger)", color: "var(--pro-lime-ink)" }
          : undefined
      }
    >
      {STATE_LABEL[state]}
    </span>
  );
}
