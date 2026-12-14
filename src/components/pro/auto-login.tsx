"use client";

import { useEffect, useRef, useState } from "react";
import { loginWithTokenAction } from "@/lib/pro/actions";

/**
 * Signs the pro in as soon as the link opens. The button is only a fallback
 * for a browser without JavaScript or a submit that did not go through.
 */
export function AutoLogin({ token }: { token: string }) {
  const form = useRef<HTMLFormElement>(null);
  const sent = useRef(false);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    if (!sent.current) {
      sent.current = true;
      form.current?.requestSubmit();
    }
    const timer = setTimeout(() => setStuck(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <form ref={form} action={loginWithTokenAction} className="mt-6">
      <input type="hidden" name="token" value={token} />
      <p
        role="status"
        className="flex items-center gap-3 text-[15px] font-semibold"
      >
        <span
          aria-hidden
          className="size-5 animate-spin rounded-full border-2 border-[var(--pro-line)] border-t-[var(--pro-lime)] motion-reduce:animate-none"
        />
        Jungiame prie darbastalio…
      </p>
      {stuck && (
        <button type="submit" className="pro-btn pro-btn-primary mt-5 w-full">
          Prisijungti
        </button>
      )}
      <noscript>
        <button type="submit" className="pro-btn pro-btn-primary mt-5 w-full">
          Prisijungti prie darbastalio
        </button>
      </noscript>
    </form>
  );
}
