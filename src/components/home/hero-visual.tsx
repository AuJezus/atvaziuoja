"use client";

import Image from "next/image";
import {
  CircleCheck,
  PaintRoller,
  PlugZap,
  Wrench,
} from "lucide-react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { softSpring } from "@/lib/motion";

const floatingTools = [
  {
    Icon: Wrench,
    className: "-left-3 top-[18%] sm:-left-6",
    delay: 0.35,
    rotate: -10,
  },
  {
    Icon: PlugZap,
    className: "-right-2 top-[34%] sm:-right-5",
    delay: 0.5,
    rotate: 9,
  },
  {
    Icon: PaintRoller,
    className: "bottom-[16%] -right-2 sm:-right-6",
    delay: 0.65,
    rotate: -7,
  },
] as const;

export function HeroVisual() {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 90, damping: 20 });
  const sy = useSpring(my, { stiffness: 90, damping: 20 });
  const imageX = useTransform(sx, [-0.5, 0.5], [-7, 7]);
  const imageY = useTransform(sy, [-0.5, 0.5], [-5, 5]);

  return (
    <motion.div
      className="relative mx-auto w-full max-w-xl lg:max-w-none"
      onMouseMove={(event) => {
        if (reduce) return;
        const rect = event.currentTarget.getBoundingClientRect();
        mx.set((event.clientX - rect.left) / rect.width - 0.5);
        my.set((event.clientY - rect.top) / rect.height - 0.5);
      }}
      onMouseLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      <div className="absolute inset-8 rounded-full bg-[#cba7eb]/30 blur-3xl" />

      <motion.div
        className="relative aspect-[4/3] overflow-hidden rounded-[32px] border border-white/80 bg-white shadow-[0_30px_80px_-42px_rgba(65,36,92,0.6)]"
        style={reduce ? undefined : { x: imageX, y: imageY }}
      >
        <Image
          src="/atvaziuoja-home-services-hero.png"
          alt="Namų ir sodo meistrai atlieka skirtingus darbus šiuolaikiniame name"
          fill
          loading="eager"
          fetchPriority="high"
          sizes="(max-width: 639px) 92vw, (max-width: 1023px) 576px, 547px"
          className="object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#241536]/40 to-transparent" />
        <div className="absolute bottom-4 left-4 right-4 flex items-center gap-3 rounded-2xl border border-white/50 bg-white/90 px-4 py-3 shadow-lg backdrop-blur-md">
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
      </motion.div>

      {floatingTools.map(({ Icon, className, delay, rotate }, index) => (
        <motion.div
          key={className}
          className={`absolute grid size-14 place-items-center rounded-2xl border border-white/90 bg-white/95 text-[var(--pine)] shadow-[0_16px_40px_-22px_rgba(65,36,92,0.7)] backdrop-blur ${className}`}
          initial={
            reduce
              ? false
              : { opacity: 0, scale: 0.72, rotate: rotate - 8 }
          }
          animate={
            reduce
              ? { opacity: 1, rotate }
              : {
                  opacity: 1,
                  scale: 1,
                  rotate: [rotate, rotate + 4, rotate],
                  y: [0, -7 - index * 2, 0],
                }
          }
          transition={
            reduce
              ? { duration: 0 }
              : {
                  opacity: { ...softSpring, delay },
                  scale: { ...softSpring, delay },
                  rotate: {
                    delay: delay + 0.3,
                    duration: 6 + index,
                    repeat: Infinity,
                    ease: "easeInOut",
                  },
                  y: {
                    delay: delay + 0.3,
                    duration: 5.5 + index,
                    repeat: Infinity,
                    ease: "easeInOut",
                  },
                }
          }
          aria-hidden
        >
          <Icon className="size-6" strokeWidth={1.8} />
        </motion.div>
      ))}
    </motion.div>
  );
}
