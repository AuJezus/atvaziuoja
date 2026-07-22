"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  categories,
  getCategory,
  timeWindows,
  urgencyOptions,
  type CategoryId,
  type UrgencyId,
} from "@/config/catalog";
import { createRequestAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { softSpring } from "@/lib/motion";

const steps = ["Paslauga", "Problema", "Laikas", "Kontaktai"] as const;

type Props = {
  initialCategory?: string;
};

export function RequestWizard({ initialCategory }: Props) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [step, setStep] = useState(initialCategory ? 1 : 0);
  const [direction, setDirection] = useState(1);
  const [category, setCategory] = useState<CategoryId | "">(
    (initialCategory as CategoryId) || "",
  );
  const [problems, setProblems] = useState<string[]>(
    initialCategory === "nezinau" ? ["nezinau"] : [],
  );
  const [description, setDescription] = useState("");
  const [urgency, setUrgency] = useState<UrgencyId>("siandien");
  const [address, setAddress] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTimeWindow, setPreferredTimeWindow] = useState("diena");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selectedCategory = useMemo(
    () => (category ? getCategory(category) : undefined),
    [category],
  );

  const needsDescription =
    category === "nezinau" || problems.includes("nezinau");

  function toggleProblem(id: string) {
    if (id === "nezinau") {
      setProblems(["nezinau"]);
      return;
    }
    setProblems((prev) => {
      const withoutUnknown = prev.filter((p) => p !== "nezinau");
      return withoutUnknown.includes(id)
        ? withoutUnknown.filter((p) => p !== id)
        : [...withoutUnknown, id];
    });
  }

  function canNext() {
    if (step === 0) return Boolean(category);
    if (step === 1) {
      if (!problems.length) return false;
      if (needsDescription && description.trim().length < 5) return false;
      return true;
    }
    if (step === 2) {
      if (address.trim().length < 3) return false;
      if (urgency === "planuojama" && !preferredDate) return false;
      return true;
    }
    return (
      name.trim().length >= 2 &&
      phone.trim().length >= 6 &&
      email.includes("@")
    );
  }

  function onSubmit() {
    if (!category || !canNext()) return;
    setError(null);
    startTransition(async () => {
      try {
        await createRequestAction({
          category,
          problems,
          description: description.trim() || undefined,
          urgency,
          address: address.trim(),
          preferredDate: preferredDate || undefined,
          preferredTimeWindow: preferredTimeWindow || undefined,
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          note: note.trim() || undefined,
        });
      } catch (err) {
        // redirect throws in next — ignore
        if (err && typeof err === "object" && "digest" in err) return;
        setError("Nepavyko išsaugoti. Bandykite dar kartą.");
      }
    });
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-8 flex items-center gap-2">
        {steps.map((label, i) => (
          <div key={label} className="flex flex-1 flex-col gap-2">
            <div
              className={cn(
                "h-1.5 rounded-full transition-colors duration-300",
                i <= step ? "bg-[var(--pine)]" : "bg-[var(--line)]",
              )}
            />
            <span
              className={cn(
                "text-xs font-medium",
                i === step ? "text-[var(--ink)]" : "text-[var(--ink-muted)]",
              )}
            >
              {label}
            </span>
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)]/90 p-5 shadow-[0_20px_60px_-40px_rgba(36,21,54,0.45)] backdrop-blur sm:p-8">
        <div className="relative overflow-hidden">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              initial={
                reduce ? false : { opacity: 0, x: direction * 28 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                reduce ? undefined : { opacity: 0, x: direction * -24 }
              }
              transition={softSpring}
            >
              {step === 0 && (
                <section>
                  <h1 className="font-heading text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
                    Kas reikia?
                  </h1>
                  <p className="mt-2 text-[var(--ink-muted)]">
                    Pasirinkite specialistą Vilniuje.
                  </p>
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    {categories.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setCategory(item.id);
                          setProblems(item.id === "nezinau" ? ["nezinau"] : []);
                        }}
                        className={cn(
                          "rounded-2xl border px-4 py-4 text-left transition",
                          category === item.id
                            ? "border-[var(--pine)] bg-[var(--pine-soft)] shadow-sm"
                            : "border-[var(--line)] bg-white/70 hover:border-[var(--pine)]/40",
                        )}
                      >
                        <div className="font-medium text-[var(--ink)]">
                          {item.label}
                        </div>
                        <div className="mt-1 text-sm text-[var(--ink-muted)]">
                          {item.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {step === 1 && selectedCategory && (
                <section>
                  <h1 className="font-heading text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
                    Kokia problema?
                  </h1>
                  <p className="mt-2 text-[var(--ink-muted)]">
                    {selectedCategory.label} — pasirinkite vieną ar daugiau.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-2">
                    {selectedCategory.problems.map((problem) => {
                      const active = problems.includes(problem.id);
                      return (
                        <button
                          key={problem.id}
                          type="button"
                          onClick={() => toggleProblem(problem.id)}
                          className={cn(
                            "rounded-full border px-4 py-2 text-sm font-medium transition",
                            active
                              ? "border-[var(--pine)] bg-[var(--pine)] text-white"
                              : "border-[var(--line)] bg-white/80 text-[var(--ink)] hover:border-[var(--pine)]/50",
                          )}
                        >
                          {problem.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-6 space-y-2">
                    <Label htmlFor="description">
                      {needsDescription
                        ? "Aprašykite problemą *"
                        : "Papildoma informacija (nebūtina)"}
                    </Label>
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Pvz. teka po kriaukle virtuvėje, pastebėjome vakar..."
                      rows={4}
                    />
                  </div>
                </section>
              )}

              {step === 2 && (
                <section>
                  <h1 className="font-heading text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
                    Kada ir kur?
                  </h1>
                  <p className="mt-2 text-[var(--ink-muted)]">
                    Kol kas aptarnaujame tik Vilnių.
                  </p>
                  <div className="mt-6 space-y-5">
                    <div className="space-y-2">
                      <Label htmlFor="address">Adresas Vilniuje *</Label>
                      <Input
                        id="address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Pvz. Gedimino pr. 1"
                      />
                    </div>
                    <div>
                      <Label className="mb-2 block">Skubumas</Label>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {urgencyOptions.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => setUrgency(option.id)}
                            className={cn(
                              "rounded-2xl border px-3 py-3 text-left transition",
                              urgency === option.id
                                ? "border-[var(--pine)] bg-[var(--pine-soft)]"
                                : "border-[var(--line)] bg-white/70",
                            )}
                          >
                            <div className="font-medium">{option.label}</div>
                            <div className="text-xs text-[var(--ink-muted)]">
                              {option.hint}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                    {urgency === "planuojama" && (
                      <div className="space-y-2">
                        <Label htmlFor="date">Pageidaujama data</Label>
                        <Input
                          id="date"
                          type="date"
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                        />
                      </div>
                    )}
                    <div>
                      <Label className="mb-2 block">Laiko langas</Label>
                      <div className="flex flex-wrap gap-2">
                        {timeWindows.map((window) => (
                          <button
                            key={window.id}
                            type="button"
                            onClick={() => setPreferredTimeWindow(window.id)}
                            className={cn(
                              "rounded-full border px-3 py-1.5 text-sm transition",
                              preferredTimeWindow === window.id
                                ? "border-[var(--pine)] bg-[var(--pine)] text-white"
                                : "border-[var(--line)] bg-white/80",
                            )}
                          >
                            {window.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {step === 3 && (
                <section>
                  <h1 className="font-heading text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
                    Kontaktai
                  </h1>
                  <p className="mt-2 text-[var(--ink-muted)]">
                    Pranešime SMS ir el. paštu, kai rasime meistrą.
                  </p>
                  <div className="mt-6 grid gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Vardas *</Label>
                      <Input
                        id="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Jonas"
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="phone">Telefonas *</Label>
                        <Input
                          id="phone"
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+370..."
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">El. paštas *</Label>
                        <Input
                          id="email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="jonas@email.lt"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="note">Pastaba (nebūtina)</Label>
                      <Textarea
                        id="note"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        rows={3}
                        placeholder="Pvz. šunys namuose, skambinti prieš atvykstant..."
                      />
                    </div>
                  </div>
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {error && (
          <p className="mt-4 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <div className="mt-8 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            disabled={step === 0 || pending}
            onClick={() => {
              if (step === 0) router.push("/");
              else {
                setDirection(-1);
                setStep((s) => s - 1);
              }
            }}
          >
            Atgal
          </Button>
          {step < 3 ? (
            <Button
              type="button"
              disabled={!canNext()}
              onClick={() => {
                setDirection(1);
                setStep((s) => s + 1);
              }}
              className="rounded-full px-6"
            >
              Toliau
            </Button>
          ) : (
            <Button
              type="button"
              disabled={!canNext() || pending}
              onClick={onSubmit}
              className="rounded-full px-6"
            >
              {pending ? "Siunčiama..." : "Pateikti užklausą"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
