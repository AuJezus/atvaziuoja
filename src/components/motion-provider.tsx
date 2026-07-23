"use client";

import type { ReactNode } from "react";
import { LazyMotion, domAnimation } from "motion/react";

/**
 * Loads only the DOM animation feature set (~15 KB) instead of the full
 * motion bundle. Components must use `m.*` instead of `motion.*` —
 * `strict` enforces this at runtime in development.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      {children}
    </LazyMotion>
  );
}
