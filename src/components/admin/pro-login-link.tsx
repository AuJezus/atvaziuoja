"use client";

import { useActionState, useState } from "react";
import {
  adminCreateProLoginLinkAction,
  type ProLoginLinkState,
} from "@/lib/actions";
import { Button } from "@/components/ui/button";

const initial: ProLoginLinkState = {};

export function ProLoginLink({ proId }: { proId: string }) {
  const [state, action, pending] = useActionState(
    adminCreateProLoginLinkAction,
    initial,
  );
  const [copied, setCopied] = useState(false);

  return (
    <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="id" value={proId} />
      <Button
        type="submit"
        variant="outline"
        className="rounded-full"
        disabled={pending}
      >
        {pending ? "Creating..." : "Create login link"}
      </Button>
      {state.link && (
        <div className="space-y-2">
          <input
            readOnly
            aria-label="One-time login link"
            value={state.link}
            onFocus={(event) => event.currentTarget.select()}
            className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 font-mono text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(state.link!);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </Button>
          <p className="text-xs text-[var(--ink-muted)]">
            Shown once. Creating another link does not cancel this one.
          </p>
        </div>
      )}
    </form>
  );
}
