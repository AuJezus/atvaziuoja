import { Check } from "lucide-react";
import { SubmitButton } from "@/components/pro/pending";
import { FormError } from "@/components/pro/ui";
import { closeOutFromOfferAction } from "@/lib/pro/offer-actions";

/**
 * After the visit: the booked fixer says the job is done and what they were
 * paid, or that it did not happen. Plain forms, so it works from a text link
 * on any phone.
 */
export function CloseoutForm({
  token,
  defaultPrice,
  today,
  error,
}: {
  token: string;
  /** The price the fixer offered, when it was a plain number. */
  defaultPrice: string;
  today: string;
  error: "price" | "day" | null;
}) {
  return (
    <section className="pro-card flex flex-col gap-4" id="uzbaigti">
      <div>
        <p className="pro-eyebrow">Po vizito</p>
        <h2 className="font-heading mt-1 text-2xl font-bold tracking-[-0.02em]">
          Ar darbas atliktas?
        </h2>
      </div>
      <FormError
        show={error !== null}
        text={
          error === "price"
            ? "Patikrinkite sumą: tik skaičiai, pvz. 65 arba 65,50."
            : "Pasirinkite dieną nuo šiandien, ne vėliau kaip po dviejų mėnesių."
        }
      />
      <form action={closeOutFromOfferAction} className="flex flex-col gap-3">
        <input type="hidden" name="token" value={token} />
        <label htmlFor="final-price" className="pro-label">
          Kiek gavote už darbą, €
        </label>
        <input
          id="final-price"
          name="price"
          inputMode="decimal"
          pattern="[0-9]+([.,][0-9]{1,2})?"
          defaultValue={defaultPrice}
          placeholder="Pvz. 80"
          autoComplete="off"
          className="pro-input text-xl font-bold"
        />
        <p className="-mt-1 text-sm text-[var(--pro-muted)]">
          Sumą matome tik mes. Pirmus tris mėnesius jokio mokesčio neimame.
        </p>
        <SubmitButton
          name="outcome"
          value="done"
          className="pro-btn pro-btn-primary min-h-14 text-base"
        >
          <Check aria-hidden className="size-5" />
          Darbas atliktas
        </SubmitButton>
      </form>

      <details className="rounded-2xl border border-[var(--pro-line)] p-4">
        <summary className="pro-link cursor-pointer text-[15px] font-bold">
          Darbas neįvyko arba dar nebaigtas
        </summary>
        <div className="mt-4 flex flex-col gap-5">
          <form
            action={closeOutFromOfferAction}
            className="flex flex-col gap-2"
          >
            <input type="hidden" name="token" value={token} />
            <label htmlFor="move-day" className="pro-label">
              Dar nebaigta arba perkėlėme: kada baigsite?
            </label>
            <input
              id="move-day"
              name="day"
              type="date"
              min={today}
              required
              className="pro-input"
            />
            <SubmitButton name="outcome" value="moved" className="pro-btn">
              Išsaugoti naują dieną
            </SubmitButton>
          </form>
          <form
            action={closeOutFromOfferAction}
            className="flex flex-col gap-2"
          >
            <input type="hidden" name="token" value={token} />
            <SubmitButton
              name="outcome"
              value="customer_cancelled"
              className="pro-btn"
            >
              Klientas atšaukė arba jo nebuvo
            </SubmitButton>
            <SubmitButton
              name="outcome"
              value="fixer_no_show"
              className="pro-btn pro-btn-danger"
            >
              Aš negalėjau atvykti
            </SubmitButton>
          </form>
        </div>
      </details>
    </section>
  );
}
