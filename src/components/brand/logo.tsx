import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/brand/logo-mark";

type LogoProps = {
  className?: string;
  variant?: "full" | "mark";
  /** Kept for call-site compatibility; mark is inline SVG. */
  priority?: boolean;
};

export function Logo({ className, variant = "full" }: LogoProps) {
  if (variant === "mark") {
    return <LogoMark className={cn("h-9 w-9", className)} />;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[var(--ink)] sm:gap-2.5",
        className,
      )}
    >
      <LogoMark className="h-8 w-8 sm:h-9 sm:w-9" labeled={false} />
      <span className="font-heading text-lg font-semibold min-[400px]:text-xl tracking-[-0.03em] sm:text-2xl">
        Atvažiuoja
        <span className="text-[var(--pine)]">.lt</span>
      </span>
    </span>
  );
}
