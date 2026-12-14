import type { ProStatus } from "@/db/schema";

/** Admin-facing labels (the admin UI is English-only). */
export const proStatusLabels: Record<ProStatus, string> = {
  new: "New",
  active: "Active",
  paused: "Paused",
  rejected: "Rejected",
};
