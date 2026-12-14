"use client";

import { useActionState, useState } from "react";
import {
  adminCreateProLoginLinkAction,
  type ProLoginLinkState,
} from "@/lib/actions";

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
      <button type="submit" className="pro-btn pro-btn-sm" disabled={pending}>
        {pending ? "Creating..." : "Create login link"}
      </button>
      {state.error && (
        <p role="alert" className="adm-note adm-note-bad">
          {state.error}
        </p>
      )}
      {state.link && (
        <div className="space-y-2">
          <input
            readOnly
            aria-label="One-time login link"
            value={state.link}
            onFocus={(event) => event.currentTarget.select()}
            className="pro-input font-mono text-xs"
          />
          <button
            type="button"
            className="pro-btn pro-btn-sm pro-btn-primary"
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
          </button>
          <p className="text-xs text-[var(--ink-muted)]">
            Shown once. Creating another link does not cancel this one.
          </p>
        </div>
      )}
    </form>
  );
}
