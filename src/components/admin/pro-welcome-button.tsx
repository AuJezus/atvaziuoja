"use client";

import { useActionState } from "react";
import {
  adminSendProWelcomeAction,
  type ProWelcomeState,
} from "@/lib/actions";

const initial: ProWelcomeState = {};

export function ProWelcomeButton({ proId }: { proId: string }) {
  const [state, action, pending] = useActionState(
    adminSendProWelcomeAction,
    initial,
  );

  return (
    <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="id" value={proId} />
      <button type="submit" className="pro-btn pro-btn-sm" disabled={pending}>
        {pending ? "Sending..." : "Send welcome email"}
      </button>
      {state.error && (
        <p role="alert" className="adm-note adm-note-bad">
          {state.error}
        </p>
      )}
      {state.sent && (
        <p role="status" className="adm-note adm-note-ok">
          Welcome email sent, with a dashboard button that works for 7 days.
        </p>
      )}
    </form>
  );
}
