import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/brand/logo-mark";

type LogoProps = {
  className?: string;
  variant?: "full" | "mark";
  /** Kept for call-site compatibility; mark is inline SVG. */
  priority?: boolean;
  /** Light wordmark for the dark header and footer. */
  onDark?: boolean;
};

export function Logo({ className, variant = "full", onDark }: LogoProps) {
  if (variant === "mark") {
    return <LogoMark className={cn("h-9 w-9", className)} />;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 sm:gap-2.5",
        onDark ? "text-white" : "text-[var(--ink)]",
        className,
      )}
    >
      <LogoMark
        className="h-8 w-8 sm:h-9 sm:w-9"
        labeled={false}
        onDark={onDark}
      />
      <span className="font-heading text-lg font-semibold min-[400px]:text-xl tracking-[-0.03em] sm:text-2xl">
        Atvažiuoja
        <span className={onDark ? "text-[var(--hivis)]" : "text-[var(--pine)]"}>
          .lt
        </span>
      </span>
    </span>
  );
}
