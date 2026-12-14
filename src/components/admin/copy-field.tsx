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
        className="pro-input min-w-0 flex-1 basis-48 font-mono text-sm"
      />
      <button
        type="button"
        onClick={() => setShown((current) => !current)}
        className="pro-btn"
      >
        {shown ? "Hide" : "Show"}
      </button>
      <button type="button" onClick={copy} className="pro-btn pro-btn-primary">
        {copied ? "Copied" : "Copy"}
      </button>
      <span role="status" className="sr-only">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </div>
  );
}
