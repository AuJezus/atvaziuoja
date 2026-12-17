/**
 * The hour the fixer would arrive, picked when saying yes, so the customer
 * is offered a real time instead of "to be agreed".
 */
export function ArrivalSelect({
  times,
  wish,
  required = true,
  labelStyle,
}: {
  times: string[];
  /** What the customer asked for, shown as the hint. */
  wish: string;
  required?: boolean;
  labelStyle?: React.CSSProperties;
}) {
  return (
    <div>
      <label htmlFor="arrive" className="pro-label" style={labelStyle}>
        {required ? "Kada atvyktumėte?" : "Pakeisti atvykimo laiką"}
      </label>
      <select
        id="arrive"
        name="arrive"
        className="pro-input"
        required={required}
        defaultValue=""
      >
        <option value="">
          {required ? "Pasirinkite laiką" : "Nekeisti"}
        </option>
        {times.map((time) => (
          <option key={time} value={time}>
            {time}
          </option>
        ))}
      </select>
      {required && (
        <p className="mt-1.5 text-sm text-[var(--pro-muted)]">
          Klientas pageidauja: {wish}. Šį laiką parodysime klientui, o jam
          sutikus darbas atsiras jūsų kalendoriuje.
        </p>
      )}
    </div>
  );
}
