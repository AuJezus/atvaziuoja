"use client";

import { useActionState } from "react";
import { requestLoginLinkAction, type LoginLinkState } from "@/lib/pro/actions";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";

const initial: LoginLinkState = { status: "idle" };

export function ProLoginForm() {
  const [state, action, pending] = useActionState(
    requestLoginLinkAction,
    initial,
  );

  if (state.status === "sent") {
    return (
      <div
        role="status"
        className="mt-6 rounded-2xl bg-[var(--pro-raised)] p-4"
      >
        <p className="font-bold text-[var(--pro-lime)]">
          {state.by === "sms" ? "Patikrinkite SMS žinutes" : "Patikrinkite el. paštą"}
        </p>
        <p className="mt-1 text-sm text-[var(--pro-muted)]">
          {state.by === "sms"
            ? "Jei šis numeris užregistruotas, išsiuntėme prisijungimo nuorodą SMS žinute. Ji galioja 30 minučių."
            : "Jei šis adresas užregistruotas, išsiuntėme prisijungimo nuorodą. Ji galioja 30 minučių. Nerandate? Pažiūrėkite šlamšto aplanke."}
        </p>
      </div>
    );
  }

  return (
    <form
      action={action}
      onSubmit={() => prepareRateLimitBypass()}
      className="mt-6 flex flex-col gap-3"
    >
      <div>
        <label className="pro-label" htmlFor="login-email">
          El. paštas arba telefono numeris
        </label>
        <input
          id="login-email"
          name="email"
          type="text"
          required
          autoComplete="username"
          placeholder="vardas@pastas.lt arba +370 6…"
          className="pro-input"
        />
      </div>
      {state.status === "error" && (
        <p
          role="alert"
          className="text-sm font-semibold text-[var(--pro-danger)]"
        >
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="pro-btn pro-btn-primary"
      >
        {pending ? "Siunčiame…" : "Atsiųsti prisijungimo nuorodą"}
      </button>
    </form>
  );
}
