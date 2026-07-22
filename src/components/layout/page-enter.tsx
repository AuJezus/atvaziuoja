"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { softSpring } from "@/lib/motion";

type PageEnterProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

/** Shared route-enter motion — same language as the landing fade-up. */
export function PageEnter({ children, className, delay = 0 }: PageEnterProps) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...softSpring, delay }}
    >
      {children}
    </motion.div>
  );
}
