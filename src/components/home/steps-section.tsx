"use client";

import {
  FileText,
  MessageSquareCheck,
  SearchCheck,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { softSpring, staggerContainer } from "@/lib/motion";

const steps = [
  {
    n: "01",
    Icon: FileText,
    t: "Aprašykite",
    d: "Pasirinkite paslaugą, problemą, adresą ir jums patogų laiką.",
  },
  {
    n: "02",
    Icon: SearchCheck,
    t: "Mes surasime",
    d: "Peržiūrėsime užklausą ir surasime tinkamą specialistą Vilniuje.",
  },
  {
    n: "03",
    Icon: MessageSquareCheck,
    t: "Gausite patvirtinimą",
    d: "SMS ir el. paštu pranešime, kuris meistras ir kada atvyks.",
  },
];

export function StepsSection() {
  const reduce = useReducedMotion();

  return (
    <section className="relative overflow-hidden border-t border-[var(--line)] bg-[var(--surface)] px-4 py-20 sm:px-6 lg:px-10">
      <div className="pointer-events-none absolute left-1/2 top-16 size-80 -translate-x-1/2 rounded-full bg-[var(--pine-soft)]/60 blur-3xl" />
      <div className="mx-auto max-w-5xl">
        <motion.div
          className="relative mx-auto max-w-2xl text-center"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={softSpring}
        >
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--pine)]">
            Paprasta nuo pradžios iki vizito
          </p>
          <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
            Trys žingsniai iki meistro
          </h2>
          <p className="mt-3 text-[var(--ink-muted)]">
            Jokių katalogų ir ilgų skambučių – pateikite vieną aiškią
            užklausą.
          </p>
        </motion.div>
        <motion.ol
          className="relative mt-10 grid gap-4 sm:grid-cols-3"
          variants={reduce ? undefined : staggerContainer}
          initial={reduce ? false : "hidden"}
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
        >
          {steps.map((item) => (
            <motion.li
              key={item.n}
              variants={
                reduce
                  ? undefined
                  : {
                      hidden: { opacity: 0, y: 20 },
                      show: {
                        opacity: 1,
                        y: 0,
                        transition: softSpring,
                      },
                    }
              }
              whileHover={reduce ? undefined : { y: -4 }}
              transition={softSpring}
              className="relative rounded-3xl border border-[var(--line)] bg-white/75 p-6 shadow-[0_20px_50px_-36px_rgba(65,36,92,0.55)] backdrop-blur"
            >
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-2xl bg-[var(--pine-soft)] text-[var(--pine)]">
                  <item.Icon className="size-5" strokeWidth={1.9} />
                </span>
                <span className="font-heading text-sm font-semibold text-[var(--lime-ink)]">
                  {item.n}
                </span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-[var(--ink)]">
                {item.t}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                {item.d}
              </p>
            </motion.li>
          ))}
        </motion.ol>
      </div>
    </section>
  );
}
