"use client";

import { useState, useTransition } from "react";
import { adminLoginAction } from "@/lib/actions";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";

export function AdminLoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="mt-6 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        startTransition(async () => {
          try {
            prepareRateLimitBypass();
            const result = await adminLoginAction(fd);
            if (result?.error) setError(result.error);
          } catch {
            // redirect throws
          }
        });
      }}
    >
      <div>
        <label className="pro-label" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          className="pro-input"
        />
      </div>
      {error && (
        <p className="adm-note adm-note-bad" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        className="pro-btn pro-btn-primary w-full"
        disabled={pending}
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
