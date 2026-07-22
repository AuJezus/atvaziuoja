import { notFound } from "next/navigation";

/** Catch unknown routes so the localized not-found page renders. */
export default function CatchAllPage() {
  notFound();
}
