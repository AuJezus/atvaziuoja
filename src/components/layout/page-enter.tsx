import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageEnterProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

/**
 * Shared route-enter motion — same language as the landing fade-up.
 * CSS-driven so content paints (and animates) before JS hydrates.
 */
export function PageEnter({ children, className, delay = 0 }: PageEnterProps) {
  return (
    <div
      className={cn("rise-in", className)}
      style={
        delay
          ? ({ "--rise-delay": `${delay}s` } as CSSProperties)
          : undefined
      }
    >
      {children}
    </div>
  );
}
