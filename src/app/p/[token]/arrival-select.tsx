import { allArrivalTimes } from "@/lib/pro/customer-offer-texts";

/**
 * The hour the fixer would arrive, picked when saying yes, so the customer
 * is offered a real time instead of "to be agreed".
 */
export function ArrivalSelect({
  times,
  wish,
  required = true,
  mustPick = false,
  labelStyle,
}: {
  /** The customer asked for another time: a new hour has to be picked. */
  mustPick?: boolean;
  times: string[];
  /** What the customer asked for, shown as the hint. */
  wish: string;
  required?: boolean;
  labelStyle?: React.CSSProperties;
}) {
  const others = allArrivalTimes().filter((time) => !times.includes(time));
  return (
    <div>
      <label htmlFor="arrive" className="pro-label" style={labelStyle}>
        {required
          ? "Kada atvyktumėte?"
          : mustPick
            ? "Naujas atvykimo laikas"
            : "Pakeisti atvykimo laiką"}
      </label>
      <select
        id="arrive"
        name="arrive"
        className="pro-input"
        required={required || mustPick}
        defaultValue=""
      >
        <option value="">
          {required || mustPick ? "Pasirinkite laiką" : "Nekeisti"}
        </option>
        <optgroup label="Kliento pageidaujamu laiku">
          {times.map((time) => (
            <option key={time} value={time}>
              {time}
            </option>
          ))}
        </optgroup>
        {others.length > 0 && (
          <optgroup label="Kitu laiku (klientas turės sutikti)">
            {others.map((time) => (
              <option key={time} value={time}>
                {time}
              </option>
            ))}
          </optgroup>
        )}
      </select>
      {required && (
        <p className="mt-1.5 text-sm text-[var(--pro-muted)]">
          Klientas pageidauja: {wish}. Jei tuo metu negalite, pasirinkite kitą
          laiką: parodysime jį klientui, o jam sutikus darbas atsiras jūsų
          kalendoriuje.
        </p>
      )}
    </div>
  );
}
