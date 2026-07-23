"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

type LogoMarkProps = {
  className?: string;
  labeled?: boolean;
};

/** Clean 3D house — front and side share one baseline. */
export function LogoMark({ className, labeled = true }: LogoMarkProps) {
  const gid = useId().replace(/:/g, "");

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
      <defs>
        <linearGradient
          id={`${gid}-bg`}
          x1="8"
          y1="4"
          x2="56"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#6B4A9E" />
          <stop offset="1" stopColor="#3D2663" />
        </linearGradient>
      </defs>

      <rect width="64" height="64" rx="16" fill={`url(#${gid}-bg)`} />

      {/* Side wall — same y=48 baseline as front */}
      <path fill="#C9A0FF" d="M36 26H50V48H36V26Z" />

      {/* Roof (right plane) — diagonal ridge kept */}
      <path fill="#A87BE8" d="M32 12L50 26H36L32 12Z" />

      {/* Front — lower center seam is vertical (x=36) */}
      <path fill="#FAF8FC" d="M32 12L18 26V48H36V26L32 12Z" />

      {/* Door */}
      <rect x="24" y="36" width="6.5" height="12" rx="1" fill="#5C3D8A" />
    </svg>
  );
}
