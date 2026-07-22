import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-20 text-center">
      <h1 className="font-heading text-3xl font-semibold">Puslapis nerastas</h1>
      <p className="mt-2 text-[var(--ink-muted)]">
        Tokios užklausos ar puslapio nėra.
      </p>
      <Button asChild className="mt-6 rounded-full">
        <Link href="/">Į pradžią</Link>
      </Button>
    </div>
  );
}
