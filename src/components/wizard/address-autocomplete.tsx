"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { AddressSuggestion } from "@/app/api/address/suggest/route";
import { prepareRateLimitBypass } from "@/lib/rate-limit-bypass";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onSelect: (suggestion: AddressSuggestion) => void;
  onClearVerified: () => void;
  invalid?: boolean;
  placeholder?: string;
};

export function AddressAutocomplete({
  value,
  onSelect,
  onClearVerified,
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
        const res = await fetch(
          `/api/address/suggest?q=${encodeURIComponent(q)}`,
          {
            signal: controller.signal,
            headers: prepareRateLimitBypass(),
          },
        );
        const data = (await res.json()) as {
          suggestions?: AddressSuggestion[];
        };
        setSuggestions(data.suggestions ?? []);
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
    <div className="relative">
      <Input
        value={query}
        aria-invalid={invalid}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={open}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => {
          const next = e.target.value;
          setQuery(next);
          if (next.trim().length < 3) {
            setSuggestions([]);
            setOpen(false);
          }
          onClearVerified();
        }}
        onFocus={() => {
          if (suggestions.length) setOpen(true);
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
                  "w-full px-3 py-2 text-left text-sm text-[var(--ink)] hover:bg-[var(--pine-soft)]",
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
