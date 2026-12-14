"use client";

import { useRef, useState } from "react";
import { SubmitButton } from "@/components/pro/pending";
import { Camera, X } from "lucide-react";
import { addJournalEntryAction } from "@/lib/pro/document-actions";
import { fileToCompressedDataUrl } from "@/lib/image-data";
import { cn } from "@/lib/utils";

const KINDS = [
  { value: "goods", label: "Medžiagos ir prekės" },
  { value: "other", label: "Kitos išlaidos" },
  { value: "taxes", label: "Mokesčiai" },
] as const;

const DOC_TYPES = [
  { value: "receipt", label: "Kasos kvitas (čekis)" },
  { value: "invoice", label: "Sąskaita faktūra" },
  { value: "other", label: "Kitas dokumentas" },
] as const;

type Props = {
  /** "expense" shows the expense columns, "income" a single income line. */
  mode: "expense" | "income";
  today: string;
  /** Above this a till receipt alone does not support the expense. */
  receiptLimit: number;
};

export function JournalEntryForm({ mode, today, receiptLimit }: Props) {
  const [kind, setKind] = useState<string>(
    mode === "income" ? "income" : "goods",
  );
  const [docType, setDocType] = useState<string>(
    mode === "income" ? "invoice" : "receipt",
  );
  const [amount, setAmount] = useState("");
  const [photo, setPhoto] = useState("");
  const [photoError, setPhotoError] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const value = Number(amount.trim().replace(",", "."));
  const overLimit =
    mode === "expense" && docType === "receipt" && value > receiptLimit;

  async function pickPhoto(file: File | undefined) {
    setPhotoError(false);
    if (!file) return;
    try {
      setPhoto(await fileToCompressedDataUrl(file));
    } catch {
      setPhoto("");
      setPhotoError(true);
    }
  }

  return (
    <form action={addJournalEntryAction} className="flex flex-col gap-4">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="photo" value={photo} />

      <div className="grid grid-cols-[1fr_1.2fr] gap-3">
        <div>
          <label className="pro-label" htmlFor={`${mode}-amount`}>
            Suma, €
          </label>
          <input
            id={`${mode}-amount`}
            name="amount"
            required
            inputMode="decimal"
            pattern="[0-9]+([.,][0-9]{1,2})?"
            placeholder="0"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="pro-input text-lg font-bold"
          />
        </div>
        <div>
          <label className="pro-label" htmlFor={`${mode}-date`}>
            Data
          </label>
          <input
            id={`${mode}-date`}
            name="date"
            type="date"
            required
            defaultValue={today}
            max={today}
            className="pro-input"
          />
        </div>
      </div>

      <div>
        <label className="pro-label" htmlFor={`${mode}-content`}>
          {mode === "income" ? "Už ką gavote" : "Ką pirkote"}
        </label>
        <input
          id={`${mode}-content`}
          name="content"
          required
          minLength={2}
          maxLength={200}
          placeholder={
            mode === "income"
              ? "Pvz., vonios remontas, UAB Namas"
              : "Pvz., maišytuvas ir žarnelės"
          }
          className="pro-input"
        />
      </div>

      {mode === "expense" && (
        <fieldset>
          <legend className="pro-label">Rūšis</legend>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={kind === item.value}
                onClick={() => setKind(item.value)}
                className={cn(
                  "pro-btn pro-btn-sm",
                  kind === item.value && "pro-btn-primary",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="pro-label" htmlFor={`${mode}-doc-type`}>
            Dokumentas
          </label>
          <select
            id={`${mode}-doc-type`}
            name="docType"
            value={docType}
            onChange={(event) => setDocType(event.target.value)}
            className="pro-input"
          >
            {DOC_TYPES.filter(
              (item) => mode === "expense" || item.value !== "receipt",
            ).map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="pro-label" htmlFor={`${mode}-doc-number`}>
            Dokumento numeris
          </label>
          <input
            id={`${mode}-doc-number`}
            name="docNumber"
            maxLength={60}
            autoComplete="off"
            placeholder="Kaip parašyta dokumente"
            className="pro-input"
          />
        </div>
      </div>

      {overLimit && (
        <p
          role="alert"
          className="rounded-2xl border border-[var(--pro-danger)] px-4 py-3 text-sm font-semibold text-[var(--pro-danger)]"
        >
          Vien čekio užtenka iki {receiptLimit} €. Brangesniam pirkiniui
          paprašykite parduotuvės sąskaitos faktūros ir čekį laikykite kartu.
        </p>
      )}

      {mode === "expense" && (
        <div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            aria-label="Dokumento nuotrauka"
            onChange={(event) => pickPhoto(event.target.files?.[0])}
          />
          {photo ? (
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--pro-line)] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo}
                alt="Dokumento nuotrauka"
                className="size-16 rounded-xl object-cover"
              />
              <p className="min-w-0 flex-1 text-sm font-semibold">
                Nuotrauka pridėta
              </p>
              <button
                type="button"
                aria-label="Pašalinti nuotrauką"
                onClick={() => {
                  setPhoto("");
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="pro-btn pro-btn-quiet pro-btn-sm px-3"
              >
                <X aria-hidden className="size-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="pro-btn w-full border-dashed"
            >
              <Camera aria-hidden className="size-5" />
              Nufotografuoti dokumentą
            </button>
          )}
          {photoError && (
            <p role="alert" className="mt-2 text-sm text-[var(--pro-danger)]">
              Nuotraukos nepavyko perskaityti. Pabandykite kitą.
            </p>
          )}
          <p className="mt-2 text-sm text-[var(--pro-muted)]">
            Nuotrauka yra atsarginė kopija, nes čekiai blunka. Popierinį
            dokumentą vis tiek pasilikite.
          </p>
        </div>
      )}

      <SubmitButton className="pro-btn pro-btn-primary">
        {mode === "income" ? "Pridėti pajamas" : "Pridėti išlaidą"}
      </SubmitButton>
    </form>
  );
}
