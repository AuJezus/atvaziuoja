import { cn } from "@/lib/utils";

type LogoMarkProps = {
  className?: string;
  labeled?: boolean;
};

/** Map pin with a house inside: hi-vis lime on ink. */
export function LogoMark({ className, labeled = true }: LogoMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={cn("shrink-0", className)}
      role={labeled ? "img" : undefined}
      aria-label={labeled ? "Atvažiuoja" : undefined}
      aria-hidden={labeled ? undefined : true}
    >
      <rect width="64" height="64" rx="15" fill="#17101F" />
      <path
        fill="#D4FF3A"
        d="M32 9c-10.5 0-19 8.3-19 18.6C13 41 27 52.5 30.3 55.4a2.6 2.6 0 0 0 3.4 0C37 52.5 51 41 51 27.6 51 17.3 42.5 9 32 9Z"
      />
      <path fill="#17101F" d="M32 17.5 22 26.2V37h7v-6.5h6V37h7V26.2Z" />
    </svg>
  );
}
