"use client";

import { useId, useMemo, useState } from "react";
import { SubmitButton } from "@/components/pro/pending";
import { Plus, Trash2 } from "lucide-react";
import type { ProDocumentLine } from "@/db/schema";
import { createDocumentAction } from "@/lib/pro/document-actions";
import { UNITS } from "@/lib/pro/units";
import { formatMoney, lineTotal, sumLines } from "@/lib/pro/money";

type Row = {
  key: number;
  name: string;
  unit: string;
  qty: string;
  price: string;
};

export type DocumentFormClient = {
  id: string;
  name: string;
  address: string | null;
};

type Props = {
  kind: "quote" | "invoice";
  clients: DocumentFormClient[];
  /** Earlier line items of this pro, offered as suggestions with prices. */
  suggestions: ProDocumentLine[];
  initial: {
    clientId: string;
    buyerName: string;
    buyerCode: string;
    buyerAddress: string;
    note: string;
    lines: ProDocumentLine[];
  };
  issueDate: string;
  dueDate: string;
  jobId?: string;
  parentId?: string;
  back: string;
};

const parse = (value: string) => Number(value.trim().replace(",", "."));
const show = (value: number) => String(value).replace(".", ",");

function toLine(row: Row): ProDocumentLine | null {
  const qty = parse(row.qty);
  const price = parse(row.price);
  if (
    !row.name.trim() ||
    !(qty > 0) ||
    !(price >= 0) ||
    row.price.trim() === ""
  ) {
    return null;
  }
  return { name: row.name.trim(), unit: row.unit, qty, price };
}

export function DocumentForm({
  kind,
  clients,
  suggestions,
  initial,
  issueDate,
  dueDate,
  jobId,
  parentId,
  back,
}: Props) {
  const listId = useId();
  const [nextKey, setNextKey] = useState(initial.lines.length + 1);
  const [rows, setRows] = useState<Row[]>(() =>
    initial.lines.length
      ? initial.lines.map((line, index) => ({
          key: index,
          name: line.name,
          unit: line.unit,
          qty: show(line.qty),
          price: show(line.price),
        }))
      : [{ key: 0, name: "", unit: "vnt.", qty: "1", price: "" }],
  );
  const [clientId, setClientId] = useState(initial.clientId);
  const [buyerName, setBuyerName] = useState(initial.buyerName);
  const [buyerAddress, setBuyerAddress] = useState(initial.buyerAddress);

  const lines = useMemo(
    () => rows.map(toLine).filter((line) => line !== null),
    [rows],
  );
  const total = sumLines(lines);
  const complete = lines.length === rows.length && lines.length > 0;

  function update(key: number, patch: Partial<Row>) {
    setRows((current) =>
      current.map((row) => {
        if (row.key !== key) return row;
        const next = { ...row, ...patch };
        // Picking a known item fills in its usual unit and price.
        if (patch.name !== undefined && row.price.trim() === "") {
          const known = suggestions.find((item) => item.name === patch.name);
          if (known) {
            next.unit = known.unit;
            next.price = show(known.price);
          }
        }
        return next;
      }),
    );
  }

  function pickClient(id: string) {
    setClientId(id);
    const client = clients.find((item) => item.id === id);
    if (client) {
      setBuyerName(client.name);
      setBuyerAddress(client.address ?? "");
    }
  }

  const isQuote = kind === "quote";

  return (
    <form action={createDocumentAction} className="flex flex-col gap-4">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      {jobId && <input type="hidden" name="jobId" value={jobId} />}
      {parentId && <input type="hidden" name="parentId" value={parentId} />}

      <section className="pro-card flex flex-col gap-4">
        <p className="pro-eyebrow">{isQuote ? "Kam sąmata" : "Pirkėjas"}</p>
        {clients.length > 0 && (
          <div>
            <label className="pro-label" htmlFor="doc-client">
              Klientas
            </label>
            <select
              id="doc-client"
              name="clientId"
              value={clientId}
              onChange={(event) => pickClient(event.target.value)}
              className="pro-input"
            >
              <option value="">Naujas klientas</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="pro-label" htmlFor="doc-buyer-name">
            Vardas ir pavardė arba įmonės pavadinimas
          </label>
          <input
            id="doc-buyer-name"
            name="buyerName"
            required
            minLength={2}
            maxLength={160}
            value={buyerName}
            onChange={(event) => setBuyerName(event.target.value)}
            autoComplete="off"
            className="pro-input"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="pro-label" htmlFor="doc-buyer-address">
              Adresas
            </label>
            <input
              id="doc-buyer-address"
              name="buyerAddress"
              maxLength={200}
              value={buyerAddress}
              onChange={(event) => setBuyerAddress(event.target.value)}
              autoComplete="off"
              className="pro-input"
            />
          </div>
          <div>
            <label className="pro-label" htmlFor="doc-buyer-code">
              Įmonės kodas (jei įmonė)
            </label>
            <input
              id="doc-buyer-code"
              name="buyerCode"
              maxLength={40}
              defaultValue={initial.buyerCode}
              inputMode="numeric"
              autoComplete="off"
              className="pro-input"
            />
          </div>
        </div>
      </section>

      <section className="pro-card flex flex-col gap-3">
        <p className="pro-eyebrow">Darbai ir medžiagos</p>
        <datalist id={listId}>
          {suggestions.map((item) => (
            <option key={item.name} value={item.name} />
          ))}
        </datalist>
        {rows.map((row, index) => {
          const line = toLine(row);
          return (
            <div
              key={row.key}
              className="flex flex-col gap-2 rounded-2xl border border-[var(--pro-line)] p-3"
            >
              <div className="flex items-center gap-2">
                <input
                  aria-label={`${index + 1} eilutės pavadinimas`}
                  value={row.name}
                  onChange={(event) =>
                    update(row.key, { name: event.target.value })
                  }
                  list={listId}
                  maxLength={200}
                  placeholder="Pvz., maišytuvo keitimas"
                  className="pro-input"
                />
                {rows.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Pašalinti ${index + 1} eilutę`}
                    onClick={() =>
                      setRows((current) =>
                        current.filter((item) => item.key !== row.key),
                      )
                    }
                    className="pro-btn pro-btn-quiet shrink-0 px-3"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-[1fr_1.1fr_1.2fr] items-end gap-2">
                <div>
                  <label className="pro-label" htmlFor={`qty-${row.key}`}>
                    Kiekis
                  </label>
                  <input
                    id={`qty-${row.key}`}
                    value={row.qty}
                    onChange={(event) =>
                      update(row.key, { qty: event.target.value })
                    }
                    inputMode="decimal"
                    className="pro-input"
                  />
                </div>
                <div>
                  <label className="pro-label" htmlFor={`unit-${row.key}`}>
                    Mato vnt.
                  </label>
                  <select
                    id={`unit-${row.key}`}
                    value={row.unit}
                    onChange={(event) =>
                      update(row.key, { unit: event.target.value })
                    }
                    className="pro-input"
                  >
                    {UNITS.map((unit) => (
                      <option key={unit}>{unit}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="pro-label" htmlFor={`price-${row.key}`}>
                    Kaina, €
                  </label>
                  <input
                    id={`price-${row.key}`}
                    value={row.price}
                    onChange={(event) =>
                      update(row.key, { price: event.target.value })
                    }
                    inputMode="decimal"
                    placeholder="0"
                    className="pro-input"
                  />
                </div>
              </div>
              <p className="text-right text-sm text-[var(--pro-muted)]">
                Suma:{" "}
                <span className="font-bold text-[var(--pro-text)]">
                  {line ? formatMoney(lineTotal(line)) : "–"}
                </span>
              </p>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setRows((current) => [
              ...current,
              { key: nextKey, name: "", unit: "vnt.", qty: "1", price: "" },
            ]);
            setNextKey(nextKey + 1);
          }}
          className="pro-btn"
        >
          <Plus aria-hidden className="size-4" />
          Pridėti eilutę
        </button>
        <div className="flex items-baseline justify-between border-t border-[var(--pro-line)] pt-3">
          <span className="text-sm font-semibold text-[var(--pro-muted)]">
            Iš viso
          </span>
          <span
            aria-live="polite"
            className="font-heading text-3xl font-bold text-[var(--pro-lime)]"
          >
            {formatMoney(total)}
          </span>
        </div>
      </section>

      <section className="pro-card flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="pro-label" htmlFor="doc-issue">
              {isQuote ? "Sąmatos data" : "Išrašymo data"}
            </label>
            <input
              id="doc-issue"
              name="issueDate"
              type="date"
              required
              defaultValue={issueDate}
              className="pro-input"
            />
          </div>
          <div>
            <label className="pro-label" htmlFor="doc-due">
              {isQuote ? "Galioja iki" : "Apmokėti iki"}
            </label>
            <input
              id="doc-due"
              name="dueDate"
              type="date"
              defaultValue={dueDate}
              className="pro-input"
            />
          </div>
        </div>
        <div>
          <label className="pro-label" htmlFor="doc-note">
            Pastaba klientui
          </label>
          <textarea
            id="doc-note"
            name="note"
            maxLength={1000}
            defaultValue={initial.note}
            placeholder={
              isQuote
                ? "Pvz., medžiagų kaina gali keistis"
                : "Pvz., garantija darbams 12 mėn."
            }
            className="pro-input"
          />
        </div>
      </section>

      <SubmitButton
        disabled={!complete}
        className="pro-btn pro-btn-primary min-h-14 text-base"
      >
        {isQuote ? "Sukurti sąmatą" : "Išrašyti sąskaitą"}
      </SubmitButton>
      {!complete && (
        <p className="-mt-2 text-center text-sm text-[var(--pro-muted)]">
          Kiekvienai eilutei reikia pavadinimo, kiekio ir kainos.
        </p>
      )}
      {!isQuote && (
        <p className="text-center text-sm text-[var(--pro-muted)]">
          Išrašytos sąskaitos keisti nebegalima. Suklydus ji anuliuojama ir
          išrašoma nauja.
        </p>
      )}
    </form>
  );
}
