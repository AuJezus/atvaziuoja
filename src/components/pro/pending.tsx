"use client";

import { useLinkStatus } from "next/link";
import { useFormStatus } from "react-dom";

/**
 * Lives inside a link. While the next page is on its way it draws the thin
 * bar along the top of the screen and marks the link, so a press is answered
 * at once even when the server takes a moment.
 */
export function LinkProgress() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="pro-progress" /> : null;
}

type SubmitButtonProps = Omit<React.ComponentProps<"button">, "type">;

/**
 * A submit button that spins and locks from the press until its form's
 * server action has answered. In a form with several named buttons only
 * the pressed one spins; the others are just locked.
 */
export function SubmitButton({
  children,
  disabled,
  name,
  value,
  ...props
}: SubmitButtonProps) {
  const status = useFormStatus();
  const mine =
    status.pending &&
    (name === undefined || status.data?.get(name) === String(value ?? ""));

  return (
    <button
      {...props}
      type="submit"
      name={name}
      value={value}
      // aria-disabled keeps the pressed button's own value in the request.
      aria-disabled={status.pending || undefined}
      disabled={disabled}
      aria-busy={mine || undefined}
      data-pending={mine || undefined}
      data-locked={status.pending || undefined}
      onClick={(event) => {
        if (status.pending) event.preventDefault();
        props.onClick?.(event);
      }}
    >
      {children}
    </button>
  );
}
