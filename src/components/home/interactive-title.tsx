"use client";

import { useRef, type MouseEvent } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { softSpring } from "@/lib/motion";

const LINE_1 = "Kai reikia meistro\u00A0—";
const LINE_2 = "atvažiuoja.";

type InteractiveTitleProps = {
  className?: string;
};

/** Headline with staggered load + magnetic mouse parallax on letters. */
export function InteractiveTitle({ className }: InteractiveTitleProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLHeadingElement>(null);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 120, damping: 18 });
  const sy = useSpring(my, { stiffness: 120, damping: 18 });

  function onMove(e: MouseEvent<HTMLHeadingElement>) {
    if (reduce || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    mx.set(px);
    my.set(py);
  }

  function onLeave() {
    mx.set(0);
    my.set(0);
  }

  return (
    <motion.h1
      ref={ref}
      className={className}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...softSpring, delay: 0.1 }}
    >
      <span className="block">
        <LetterRow text={LINE_1} sx={sx} sy={sy} reduce={!!reduce} baseDelay={0.12} />
      </span>
      <span className="mt-1 block text-[var(--pine)] sm:mt-2">
        <LetterRow
          text={LINE_2}
          sx={sx}
          sy={sy}
          reduce={!!reduce}
          baseDelay={0.28}
          accent
        />
      </span>
    </motion.h1>
  );
}

function LetterRow({
  text,
  sx,
  sy,
  reduce,
  baseDelay,
  accent = false,
}: {
  text: string;
  sx: ReturnType<typeof useSpring>;
  sy: ReturnType<typeof useSpring>;
  reduce: boolean;
  baseDelay: number;
  accent?: boolean;
}) {
  const words = text.split(" ");

  return (
    <span className="inline flex-wrap">
      {words.map((word, wordIndex) => {
        const wordStart = words
          .slice(0, wordIndex)
          .reduce((length, previousWord) => length + previousWord.length + 1, 0);

        return (
          <span
            key={`${word}-${wordIndex}`}
            className="inline-flex whitespace-nowrap"
          >
            {word.split("").map((char, letterIndex) => {
              const index = wordStart + letterIndex;

              return (
                <MagneticLetter
                  key={`${char}-${index}`}
                  char={char}
                  index={index}
                  sx={sx}
                  sy={sy}
                  reduce={reduce}
                  delay={baseDelay + index * 0.018}
                  accent={accent}
                />
              );
            })}
            {wordIndex < words.length - 1 ? (
              <span className="inline-block w-[0.28em]">&nbsp;</span>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}

function MagneticLetter({
  char,
  index,
  sx,
  sy,
  reduce,
  delay,
  accent,
}: {
  char: string;
  index: number;
  sx: ReturnType<typeof useSpring>;
  sy: ReturnType<typeof useSpring>;
  reduce: boolean;
  delay: number;
  accent: boolean;
}) {
  const strength = 10 + (index % 5) * 1.4;
  const x = useTransform(sx, (v) => (reduce ? 0 : v * strength));
  const y = useTransform(sy, (v) => (reduce ? 0 : v * strength * 0.85));
  const rotate = useTransform(sx, (v) => (reduce ? 0 : v * (accent ? 8 : 5)));
  const transform = useMotionTemplate`translateX(${x}px) translateY(${y}px) rotate(${rotate}deg)`;

  if (char === " ") {
    return <span className="inline-block w-[0.28em]">&nbsp;</span>;
  }

  return (
    <motion.span
      className="inline-block will-change-transform"
      style={reduce ? undefined : { transform }}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...softSpring, delay }}
    >
      {char}
    </motion.span>
  );
}
