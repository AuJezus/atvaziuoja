"use client";

import {
  useEffect,
  useRef,
  type CSSProperties,
  type MouseEvent,
} from "react";

type InteractiveTitleProps = {
  line1: string;
  line2: string;
  className?: string;
};

/**
 * Headline with staggered CSS entrance + magnetic mouse parallax on letters.
 * The parallax is a single rAF loop writing transforms directly — no
 * animation library, no per-letter component state — so hydration is cheap
 * and the headline paints before any JS loads (critical for LCP).
 */
export function InteractiveTitle({
  line1,
  line2,
  className,
}: InteractiveTitleProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const target = useRef({ x: 0, y: 0 });
  const current = useRef({ x: 0, y: 0 });
  const raf = useRef<number | null>(null);
  const reduce = useRef(false);

  useEffect(() => {
    reduce.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    return () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    };
  }, []);

  function tick() {
    raf.current = null;
    const el = ref.current;
    if (!el) return;

    // Spring-like easing toward the target.
    const cur = current.current;
    const tgt = target.current;
    cur.x += (tgt.x - cur.x) * 0.14;
    cur.y += (tgt.y - cur.y) * 0.14;

    const letters = el.querySelectorAll<HTMLElement>("[data-letter]");
    letters.forEach((letter, index) => {
      const strength = 10 + (index % 5) * 1.4;
      const accent = letter.dataset.letter === "accent";
      const x = cur.x * strength;
      const y = cur.y * strength * 0.85;
      const rot = cur.x * (accent ? 8 : 5);
      letter.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg)`;
    });

    const settled =
      Math.abs(tgt.x - cur.x) < 0.001 && Math.abs(tgt.y - cur.y) < 0.001;
    if (!settled) raf.current = requestAnimationFrame(tick);
  }

  function schedule() {
    if (raf.current === null) raf.current = requestAnimationFrame(tick);
  }

  function onMove(e: MouseEvent<HTMLHeadingElement>) {
    if (reduce.current || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    target.current.x = (e.clientX - rect.left) / rect.width - 0.5;
    target.current.y = (e.clientY - rect.top) / rect.height - 0.5;
    schedule();
  }

  function onLeave() {
    target.current.x = 0;
    target.current.y = 0;
    schedule();
  }

  return (
    <h1
      ref={ref}
      className={className}
      // Letters are split into spans for the animation, so give assistive
      // tech the sentence as one string instead of single letters.
      aria-label={`${line1} ${line2}`}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      <span aria-hidden className="block">
        <LetterRow text={line1} baseDelay={0.06} />
      </span>{" "}
      <span aria-hidden className="mt-1 block text-[var(--pine)] sm:mt-2">
        <LetterRow text={line2} baseDelay={0.22} accent />
      </span>
    </h1>
  );
}

function LetterRow({
  text,
  baseDelay,
  accent = false,
}: {
  text: string;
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
              const delay = baseDelay + (wordStart + letterIndex) * 0.018;

              return (
                <span
                  key={`${char}-${wordStart + letterIndex}`}
                  className="rise-in inline-block"
                  style={{ "--rise-delay": `${delay}s` } as CSSProperties}
                >
                  <span
                    data-letter={accent ? "accent" : "base"}
                    className="inline-block will-change-transform"
                  >
                    {char}
                  </span>
                </span>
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
