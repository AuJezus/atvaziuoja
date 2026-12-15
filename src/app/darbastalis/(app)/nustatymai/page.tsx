import { LogOut } from "lucide-react";
import { SubmitButton } from "@/components/pro/pending";
import { FormError, PageHeader, SavedNote } from "@/components/pro/ui";
import { proLogoutAction, saveWorkHoursAction } from "@/lib/pro/actions";
import { saveSellerAction } from "@/lib/pro/document-actions";
import { DEFAULT_INVOICE_SERIES } from "@/lib/pro/documents";
import { requirePro } from "@/lib/pro/auth";
import { workHoursOf } from "@/lib/pro/data";
import { WEEKDAY_LONG, WEEKDAY_SHORT } from "@/lib/pro/time";

export const metadata = { title: "Nustatymai" };

type Props = {
  searchParams: Promise<{ klaida?: string; issaugota?: string; po?: string }>;
};

export default async function ProSettingsPage({ searchParams }: Props) {
  const pro = await requirePro();
  const query = await searchParams;
  const hours = workHoursOf(pro);
  const seller = pro.seller;
  const sellerError = query.klaida === "rekvizitai";

  return (
    <div className="pro-rise mx-auto max-w-2xl">
      <PageHeader title="Nustatymai" />
      <div className="flex flex-col gap-4">
        <SavedNote show={Boolean(query.issaugota)} />
        <FormError
          show={Boolean(query.klaida) && !sellerError}
          text="Pasirinkite bent vieną dieną ir patikrinkite, kad pabaiga vėliau nei pradžia."
        />

        <form
          action={saveWorkHoursAction}
          className="pro-card flex flex-col gap-4"
        >
          <div>
            <p className="pro-eyebrow">Darbo laikas</p>
            <p className="mt-1 text-sm text-[var(--pro-muted)]">
              Pagal jį kalendorius skaičiuoja laisvus laikus.
            </p>
          </div>
          <fieldset>
            <legend className="pro-label">Darbo dienos</legend>
            <div className="flex gap-1.5">
              {WEEKDAY_SHORT.map((label, index) => (
                <label key={label} className="pro-day-check">
                  <input
                    type="checkbox"
                    name="days"
                    value={index + 1}
                    defaultChecked={hours.days.includes(index + 1)}
                    aria-label={WEEKDAY_LONG[index]}
                  />
                  <span aria-hidden>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="pro-label" htmlFor="hours-from">
                Pradžia
              </label>
              <input
                id="hours-from"
                name="from"
                type="time"
                required
                defaultValue={hours.from}
                className="pro-input"
              />
            </div>
            <div>
              <label className="pro-label" htmlFor="hours-to">
                Pabaiga
              </label>
              <input
                id="hours-to"
                name="to"
                type="time"
                required
                defaultValue={hours.to}
                className="pro-input"
              />
            </div>
          </div>
          <SubmitButton className="pro-btn pro-btn-primary">
            Išsaugoti darbo laiką
          </SubmitButton>
        </form>

        <form
          id="rekvizitai"
          action={saveSellerAction}
          className="pro-card flex scroll-mt-6 flex-col gap-4"
        >
          <div>
            <p className="pro-eyebrow">Sąskaitų rekvizitai</p>
            <p className="mt-1 text-sm text-[var(--pro-muted)]">
              Tai, kas spausdinama sąmatose, sąskaitose ir kvituose. Skirta
              dirbantiems pagal individualios veiklos pažymą ir nesantiems PVM
              mokėtojais.
            </p>
          </div>
          <FormError
            show={sellerError}
            text="Patikrinkite rekvizitus: vardas, pažymos numeris ir adresas būtini, sąskaitos numeris turi būti IBAN formato (LT...)."
          />
          {query.po && <input type="hidden" name="back" value={query.po} />}
          <div>
            <label className="pro-label" htmlFor="seller-name">
              Vardas ir pavardė
            </label>
            <input
              id="seller-name"
              name="legalName"
              required
              minLength={3}
              maxLength={120}
              defaultValue={seller?.legalName ?? pro.name}
              autoComplete="name"
              className="pro-input"
            />
          </div>
          <div>
            <label className="pro-label" htmlFor="seller-cert">
              Individualios veiklos pažymos numeris
            </label>
            <input
              id="seller-cert"
              name="certNo"
              required
              minLength={3}
              maxLength={40}
              defaultValue={seller?.certNo}
              autoComplete="off"
              className="pro-input"
            />
            <p className="mt-1.5 text-sm text-[var(--pro-muted)]">
              Rasite „Mano VMI“ prie išduotų pažymų.
            </p>
          </div>
          <div>
            <label className="pro-label" htmlFor="seller-address">
              Adresas
            </label>
            <input
              id="seller-address"
              name="address"
              required
              minLength={3}
              maxLength={200}
              defaultValue={seller?.address}
              autoComplete="street-address"
              placeholder="Gatvė, namas, miestas"
              className="pro-input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="pro-label" htmlFor="seller-iban">
                Banko sąskaita (IBAN)
              </label>
              <input
                id="seller-iban"
                name="iban"
                maxLength={42}
                defaultValue={seller?.iban ?? ""}
                autoComplete="off"
                placeholder="LT00 0000 0000 0000 0000"
                className="pro-input"
              />
              <p className="mt-1 text-xs text-[var(--pro-muted)]">
                Rodoma sąskaitose, kad klientas žinotų, kur pervesti pinigus.
              </p>
            </div>
            <div>
              <label className="pro-label" htmlFor="seller-bank">
                Bankas
              </label>
              <input
                id="seller-bank"
                name="bank"
                maxLength={80}
                defaultValue={seller?.bank ?? ""}
                autoComplete="off"
                placeholder="Pvz., Swedbank"
                className="pro-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="pro-label" htmlFor="seller-series">
                Sąskaitų serija
              </label>
              <input
                id="seller-series"
                name="invoiceSeries"
                maxLength={10}
                defaultValue={seller?.invoiceSeries ?? DEFAULT_INVOICE_SERIES}
                autoComplete="off"
                className="pro-input"
              />
            </div>
            <div>
              <label className="pro-label" htmlFor="seller-start">
                Pradėti nuo numerio
              </label>
              <input
                id="seller-start"
                name="invoiceStart"
                inputMode="numeric"
                pattern="[0-9]{1,6}"
                defaultValue={seller?.invoiceStart ?? 1}
                autoComplete="off"
                className="pro-input"
              />
            </div>
          </div>
          <p className="-mt-1 text-sm text-[var(--pro-muted)]">
            Jau išrašinėjote sąskaitas kitur? Įrašykite tą pačią seriją ir kitą
            laisvą numerį, kad numeracija tęstųsi.
          </p>
          <SubmitButton className="pro-btn pro-btn-primary">
            Išsaugoti rekvizitus
          </SubmitButton>
        </form>

        <section className="pro-card">
          <p className="pro-eyebrow">Paskyra</p>
          <dl className="mt-3 grid gap-3 text-[15px] sm:grid-cols-2">
            <div>
              <dt className="text-sm text-[var(--pro-muted)]">Vardas</dt>
              <dd className="font-bold">{pro.name}</dd>
            </div>
            <div>
              <dt className="text-sm text-[var(--pro-muted)]">Telefonas</dt>
              <dd className="font-bold">{pro.phone}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm text-[var(--pro-muted)]">El. paštas</dt>
              <dd className="font-bold break-all">
                {pro.email ?? "Nenurodytas"}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-[var(--pro-muted)]">
            Norite pakeisti šiuos duomenis? Parašykite mums ir pakeisime.
          </p>
        </section>

        <form action={proLogoutAction}>
          <SubmitButton className="pro-btn w-full">
            <LogOut aria-hidden className="size-4" />
            Atsijungti
          </SubmitButton>
        </form>
      </div>
    </div>
  );
}
