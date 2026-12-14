"use client";

import { useState } from "react";

/** A read-only value with a Copy button; the value is hidden until asked for. */
export function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <input
        readOnly
        aria-label={label}
        type={shown ? "text" : "password"}
        value={value}
        onFocus={(event) => event.currentTarget.select()}
        className="h-11 min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-white px-3 font-mono text-sm"
      />
      <button
        type="button"
        onClick={() => setShown((current) => !current)}
        className="inline-flex h-11 items-center rounded-full border border-[var(--line)] bg-white px-4 text-sm font-medium"
      >
        {shown ? "Hide" : "Show"}
      </button>
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-11 items-center rounded-full bg-[var(--pine)] px-5 text-sm font-medium text-white hover:bg-[var(--pine)]/90"
      >
        {copied ? "Copied" : "Copy"}
      </button>
      <span role="status" className="sr-only">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </div>
  );
}
