import type { ProClient, ProJob } from "@/db/schema";
import { SubmitButton } from "@/components/pro/pending";
import { saveJobAction } from "@/lib/pro/actions";
import { dayKey, timeValue } from "@/lib/pro/time";

const DURATIONS = [30, 60, 90, 120, 180, 240, 360, 480];

function durationLabel(minutes: number) {
  if (minutes < 60) return `${minutes} min.`;
  const hours = minutes / 60;
  return `${String(hours).replace(".", ",")} val.`;
}

type Props = {
  clients: ProClient[];
  job?: ProJob;
  /** Prefill from a free calendar slot. */
  day?: string;
  time?: string;
  clientId?: string;
  back: string;
};

export function JobForm({ clients, job, day, time, clientId, back }: Props) {
  const startMs = job?.startsAt?.getTime();
  const selectedClient = job?.clientId ?? clientId ?? "";
  const durations = DURATIONS.includes(job?.durationMin ?? 60)
    ? DURATIONS
    : [...DURATIONS, job!.durationMin].sort((a, b) => a - b);

  return (
    <form action={saveJobAction} className="flex flex-col gap-4">
      {job && <input type="hidden" name="id" value={job.id} />}
      <input type="hidden" name="back" value={back} />

      <section className="pro-card flex flex-col gap-4">
        <div>
          <label className="pro-label" htmlFor="job-title">
            Koks darbas?
          </label>
          <input
            id="job-title"
            name="title"
            required
            minLength={2}
            maxLength={120}
            defaultValue={job?.title}
            placeholder="Pvz., maišytuvo keitimas"
            className="pro-input"
            autoFocus={!job}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="pro-label" htmlFor="job-day">
              Diena
            </label>
            <input
              id="job-day"
              name="day"
              type="date"
              defaultValue={startMs ? dayKey(startMs) : day}
              className="pro-input"
            />
          </div>
          <div>
            <label className="pro-label" htmlFor="job-time">
              Laikas
            </label>
            <input
              id="job-time"
              name="time"
              type="time"
              step={900}
              defaultValue={startMs ? timeValue(startMs) : time}
              className="pro-input"
            />
          </div>
          <div>
            <label className="pro-label" htmlFor="job-duration">
              Trukmė
            </label>
            <select
              id="job-duration"
              name="durationMin"
              defaultValue={job?.durationMin ?? 60}
              className="pro-input"
            >
              {durations.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {durationLabel(minutes)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="pro-label" htmlFor="job-price">
              Kaina, €
            </label>
            <input
              id="job-price"
              name="price"
              inputMode="decimal"
              pattern="[0-9]+([.,][0-9]{1,2})?"
              defaultValue={job?.price ?? ""}
              placeholder="0"
              className="pro-input"
            />
          </div>
        </div>
        <p className="-mt-1 text-sm text-[var(--pro-muted)]">
          Dienos ir laiko dar nežinote? Palikite tuščius, darbas atsiras prie
          „Reikia sutarti laiką“.
        </p>
      </section>

      <section className="pro-card flex flex-col gap-4">
        {clients.length > 0 && (
          <div>
            <label className="pro-label" htmlFor="job-client">
              Klientas
            </label>
            <select
              id="job-client"
              name="clientId"
              defaultValue={selectedClient}
              className="pro-input"
            >
              <option value="">Naujas klientas (įrašykite žemiau)</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                  {client.phone ? ` · ${client.phone}` : ""}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="pro-label" htmlFor="job-client-name">
              {clients.length > 0 ? "Naujo kliento vardas" : "Kliento vardas"}
            </label>
            <input
              id="job-client-name"
              name="clientName"
              maxLength={120}
              autoComplete="off"
              className="pro-input"
            />
          </div>
          <div>
            <label className="pro-label" htmlFor="job-client-phone">
              Telefonas
            </label>
            <input
              id="job-client-phone"
              name="clientPhone"
              type="tel"
              maxLength={30}
              autoComplete="off"
              placeholder="+370"
              className="pro-input"
            />
          </div>
        </div>
        <div>
          <label className="pro-label" htmlFor="job-address">
            Adresas
          </label>
          <input
            id="job-address"
            name="address"
            maxLength={200}
            defaultValue={job?.address ?? ""}
            placeholder="Gatvė, namas, butas"
            className="pro-input"
          />
        </div>
        <div>
          <label className="pro-label" htmlFor="job-note">
            Pastabos
          </label>
          <textarea
            id="job-note"
            name="note"
            maxLength={2000}
            defaultValue={job?.note ?? ""}
            placeholder="Ką pasiimti, durų kodas, kas sutarta"
            className="pro-input"
          />
        </div>
      </section>

      <SubmitButton className="pro-btn pro-btn-primary">
        {job ? "Išsaugoti pakeitimus" : "Išsaugoti darbą"}
      </SubmitButton>
    </form>
  );
}
