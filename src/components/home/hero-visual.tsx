"use client";

import { useRef, type CSSProperties, type MouseEvent } from "react";
import Image from "next/image";
import {
  CircleCheck,
  PaintRoller,
  PlugZap,
  Wrench,
} from "lucide-react";

const floatingTools = [
  {
    Icon: Wrench,
    className: "-left-3 top-[18%] sm:-left-6",
    floatClass: "animate-float",
    delay: 0.35,
    rotate: -10,
  },
  {
    Icon: PlugZap,
    className: "-right-2 top-[34%] sm:-right-5",
    floatClass: "animate-float-delayed",
    delay: 0.5,
    rotate: 9,
  },
  {
    Icon: PaintRoller,
    className: "bottom-[16%] -right-2 sm:-right-6",
    floatClass: "animate-float-slow",
    delay: 0.65,
    rotate: -7,
  },
] as const;

export function HeroVisual() {
  const cardRef = useRef<HTMLDivElement>(null);

  function onMouseMove(event: MouseEvent<HTMLDivElement>) {
    const card = cardRef.current;
    if (!card) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `translate(${px * 14}px, ${py * 10}px)`;
  }

  function onMouseLeave() {
    const card = cardRef.current;
    if (card) card.style.transform = "translate(0px, 0px)";
  }

  return (
    <div
      className="relative mx-auto w-full max-w-xl lg:max-w-none"
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
    >
      <div className="absolute -inset-2 rounded-full bg-[radial-gradient(closest-side,#cba7eb,transparent_72%)] opacity-40" />

      <div
        ref={cardRef}
        className="relative aspect-[4/3] overflow-hidden rounded-[32px] border border-white/80 bg-white shadow-[0_30px_80px_-42px_rgba(65,36,92,0.6)] transition-transform duration-300 ease-out"
      >
        <Image
          src="/atvaziuoja-home-services-hero.png"
          alt="Namų ir sodo meistrai atlieka skirtingus darbus šiuolaikiniame name"
          fill
          preload
          fetchPriority="high"
          sizes="(max-width: 639px) 92vw, (max-width: 1023px) 576px, 547px"
          className="object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#241536]/40 to-transparent" />
        <div className="absolute bottom-4 left-4 right-4 flex items-center gap-3 rounded-2xl border border-white/50 bg-white/95 px-4 py-3 shadow-lg">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--pine-soft)] text-[var(--pine)]">
            <CircleCheck className="size-5" strokeWidth={2} />
          </span>
          <div>
            <p className="text-sm font-semibold text-[var(--ink)]">
              Viena užklausa
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              Mes surandame tinkamą specialistą
            </p>
          </div>
        </div>
      </div>

      {floatingTools.map(({ Icon, className, floatClass, delay, rotate }) => (
        <div
          key={className}
          className={`rise-in absolute ${className}`}
          style={{ "--rise-delay": `${delay}s` } as CSSProperties}
          aria-hidden
        >
          <div
            className={`grid size-14 place-items-center rounded-2xl border border-white/90 bg-white text-[var(--pine)] shadow-[0_16px_40px_-22px_rgba(65,36,92,0.7)] ${floatClass}`}
            style={{ rotate: `${rotate}deg` }}
          >
            <Icon className="size-6" strokeWidth={1.8} />
          </div>
        </div>
      ))}
    </div>
  );
}
