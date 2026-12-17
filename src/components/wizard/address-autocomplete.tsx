"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { UseFormSetValue } from "react-hook-form";
import { useTranslations } from "next-intl";
import type { AddressSuggestion } from "@/app/api/address/suggest/route";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import type { WizardFormValues } from "@/lib/request-schema";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onSelect: (suggestion: AddressSuggestion) => void;
  /** Every keystroke: the text is no longer a picked, verified address. */
  onType: (text: string) => void;
  invalid?: boolean;
  placeholder?: string;
};

/** Writes a picked (or auto-matched) suggestion into the request form. */
export function applyAddressSuggestion(
  setValue: UseFormSetValue<WizardFormValues>,
  suggestion: AddressSuggestion,
) {
  setValue("address", suggestion.addressText, { shouldDirty: true });
  setValue(
    "addressStructured",
    {
      addressText: suggestion.addressText,
      street: suggestion.street,
      building: suggestion.building,
      flat: suggestion.flat,
      postCode: suggestion.postCode,
      city: suggestion.city,
      municipality: suggestion.municipality,
    },
    { shouldDirty: true },
  );
  setValue("lat", suggestion.lat ?? null);
  setValue("lon", suggestion.lon ?? null);
  setValue("addressVerified", true, { shouldDirty: true });
  setValue("addressUnlisted", false);
}

export async function fetchAddressSuggestions(
  query: string,
  signal?: AbortSignal,
): Promise<AddressSuggestion[]> {
  const res = await fetch(`/api/address/suggest?q=${encodeURIComponent(query)}`, {
    signal,
    headers: prepareRateLimitBypass(),
  });
  const data = (await res.json()) as { suggestions?: AddressSuggestion[] };
  return data.suggestions ?? [];
}

export function AddressAutocomplete({
  value,
  onSelect,
  onType,
  invalid,
  placeholder,
}: Props) {
  const t = useTranslations("wizard.schedule");
  const listId = useId();
  const [query, setQuery] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  /** Query strings set by a pick / parent sync — do not hit the API for these. */
  const [suppressQuery, setSuppressQuery] = useState<string | null>(
    value || null,
  );
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [prevInvalid, setPrevInvalid] = useState(Boolean(invalid));

  // "Toliau" was refused: show the list again so the fix is one tap away.
  if (Boolean(invalid) !== prevInvalid) {
    setPrevInvalid(Boolean(invalid));
    if (invalid && suggestions.length > 0) setOpen(true);
  }

  // Mirror the form value without an effect (React "adjusting state when props change").
  if (value !== prevValue) {
    setPrevValue(value);
    setQuery(value);
    setSuppressQuery(value);
  }

  useEffect(() => {
    // Selected / externally set addresses must not trigger another lookup.
    if (suppressQuery !== null && query === suppressQuery) return;

    const q = query.trim();
    if (q.length < 3) return;

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      try {
        setSuggestions(await fetchAddressSuggestions(q, controller.signal));
        setOpen(true);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSuggestions([]);
        }
      } finally {
        if (abortRef.current === controller) setLoading(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query, suppressQuery]);

  function pickSuggestion(item: AddressSuggestion) {
    abortRef.current?.abort();
    setLoading(false);
    setSuggestions([]);
    setSuppressQuery(item.addressText);
    setQuery(item.addressText);
    setOpen(false);
    onSelect(item);
  }

  return (
    <div ref={boxRef} className="relative scroll-mt-24">
      <Input
        value={query}
        aria-invalid={invalid}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={open}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="search"
        onKeyDown={(e) => {
          // The phone keyboard's Enter must not submit or skip the list.
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (open && suggestions.length > 0) pickSuggestion(suggestions[0]);
        }}
        onChange={(e) => {
          const next = e.target.value;
          setQuery(next);
          // The parent stores the same text; do not treat it as a pick.
          setPrevValue(next);
          setSuppressQuery(null);
          if (next.trim().length < 3) {
            setSuggestions([]);
            setOpen(false);
          }
          onType(next);
        }}
        onFocus={() => {
          if (suggestions.length) setOpen(true);
          // On a phone the keyboard covers half the screen: lift the field so
          // the suggestions below it stay in view.
          if (window.matchMedia("(max-width: 640px)").matches) {
            setTimeout(
              () =>
                boxRef.current?.scrollIntoView({
                  block: "start",
                  behavior: "smooth",
                }),
              250,
            );
          }
        }}
        onBlur={() => {
          // Allow click on suggestion before closing.
          setTimeout(() => setOpen(false), 150);
        }}
      />
      {loading ? (
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          {t("addressSearching")}
        </p>
      ) : null}
      {open && suggestions.length > 0 ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-[var(--line)] bg-[var(--card)] py-1 shadow-lg"
        >
          {suggestions.map((item) => (
            <li
              key={item.id}
              role="option"
              aria-selected={query === item.addressText}
            >
              <button
                type="button"
                className={cn(
                  "w-full px-3 py-3 text-left text-base text-[var(--ink)] hover:bg-[var(--pine-soft)] active:bg-[var(--pine-soft)] sm:py-2 sm:text-sm",
                )}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pickSuggestion(item)}
              >
                {item.addressText}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
