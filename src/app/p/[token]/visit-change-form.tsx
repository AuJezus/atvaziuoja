import { SubmitButton } from "@/components/pro/pending";
import { FormError } from "@/components/pro/ui";
import { proposeVisitChangeFromOfferAction } from "@/lib/pro/offer-actions";
import { allArrivalTimes } from "@/lib/pro/customer-offer-texts";

/**
 * Before the visit: the booked fixer who cannot come at the agreed time
 * proposes another. Plain form, so it works from a text link on any phone.
 */
export function VisitChangeForm({
  token,
  today,
  agreed,
  asked,
  error,
}: {
  token: string;
  today: string;
  /** The time that holds now, as the customer sees it. */
  agreed: string | null;
  /** The fixer's proposal the customer has not answered yet. */
  asked: string | null;
  error: boolean;
}) {
  return (
    <section className="pro-card flex flex-col gap-3" id="laikas">
      <div>
        <p className="pro-eyebrow">Vizito laikas</p>
        <p className="mt-1 text-lg font-bold">{agreed ?? "Nesutartas"}</p>
      </div>
      {asked && (
        <p className="rounded-2xl bg-[var(--pro-lime)] p-3 text-[15px] font-semibold text-[var(--pro-lime-ink)]">
          Kliento paprašėme perkelti vizitą: {asked}. Kol jis nesutiko, galioja
          sutartas laikas. Atsakymą gausite SMS žinute.
        </p>
      )}
      <FormError
        show={error}
        text="Pasirinkite būsimą dieną (ne vėliau kaip po dviejų mėnesių) ir valandą, kuri skiriasi nuo sutartos."
      />
      <details
        className="rounded-2xl border border-[var(--pro-line)] p-4"
        open={error}
      >
        <summary className="pro-link cursor-pointer text-[15px] font-bold">
          {asked ? "Pasiūlyti dar kitą laiką" : "Negaliu atvykti šiuo laiku"}
        </summary>
        <form
          action={proposeVisitChangeFromOfferAction}
          className="mt-4 flex flex-col gap-3"
        >
          <input type="hidden" name="token" value={token} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="change-day" className="pro-label">
                Nauja diena
              </label>
              <input
                id="change-day"
                name="day"
                type="date"
                min={today}
                required
                className="pro-input"
              />
            </div>
            <div>
              <label htmlFor="change-time" className="pro-label">
                Atvykimo laikas
              </label>
              <select
                id="change-time"
                name="time"
                required
                defaultValue=""
                className="pro-input"
              >
                <option value="">Pasirinkite</option>
                {allArrivalTimes().map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <SubmitButton className="pro-btn">
            Paprašyti kliento perkelti
          </SubmitButton>
          <p className="text-sm text-[var(--pro-muted)]">
            Klientas gaus SMS ir turės sutikti. Jei visai negalite atvykti,
            atsakykite į mūsų SMS arba paskambinkite.
          </p>
        </form>
      </details>
    </section>
  );
}
