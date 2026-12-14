"use client";

import { useRef, type MouseEvent } from "react";
import type { CategoryId } from "@/config/catalog";

type Room = {
  id: CategoryId;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Line drawing of what gets fixed in this room. */
  icon: string;
};

const ROOMS: Room[] = [
  {
    id: "santechnikas",
    x: 60,
    y: 150,
    w: 160,
    h: 120,
    icon: "M95 222h90v10a16 16 0 0 1-16 16h-58a16 16 0 0 1-16-16zM110 222v-26a10 10 0 0 1 20 0M150 196v8M162 190v8",
  },
  {
    id: "baldininkas",
    x: 220,
    y: 150,
    w: 160,
    h: 120,
    icon: "M262 184h76v72h-76zM300 184v72M292 220h-5M313 220h-5M268 256v8M332 256v8",
  },
  {
    id: "dazytojas",
    x: 380,
    y: 150,
    w: 120,
    h: 120,
    icon: "M410 190h46v18h-46zM456 199h12v22h-30v26",
  },
  {
    id: "valymas",
    x: 60,
    y: 270,
    w: 160,
    h: 120,
    icon: "M140 304v20M140 344v20M110 334h20M150 334h20M176 300v12M170 306h12M104 362v10M99 367h10",
  },
  {
    id: "elektrikas",
    x: 220,
    y: 270,
    w: 160,
    h: 120,
    icon: "M300 270v30M282 322a18 18 0 1 1 36 0c0 10-8 13-8 22h-20c0-9-8-12-8-22zM292 356h16",
  },
  {
    id: "meistras",
    x: 380,
    y: 270,
    w: 120,
    h: 120,
    icon: "M416 390v-82h48v82M454 350h-7",
  },
];

/**
 * The site's one "3D" piece: a cutaway house drawn in SVG and tilted with a
 * CSS perspective transform, so it costs no library and no extra request.
 * The room for the picked job lights up and the van pulls in. Decorative —
 * the same information is in the price panel next to it.
 */
export function CutawayHouse({
  active,
  pulse,
}: {
  active: CategoryId;
  /** Changes on every pick so the van animation replays. */
  pulse: number;
}) {
  const ref = useRef<SVGSVGElement>(null);

  function onMove(event: MouseEvent<HTMLDivElement>) {
    const svg = ref.current;
    if (!svg) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    svg.style.transform = `perspective(1400px) rotateY(${-12 + px * 14}deg) rotateX(${5 - py * 10}deg)`;
  }

  function onLeave() {
    if (ref.current) ref.current.style.transform = "";
  }

  const on = (id: CategoryId) => id === active;
  const fill = (id: CategoryId) =>
    on(id) ? "var(--hivis)" : "var(--night-raised)";
  const ink = (id: CategoryId) =>
    on(id) ? "var(--night)" : "var(--night-muted)";

  return (
    <div
      aria-hidden
      className="mx-auto w-full max-w-md lg:max-w-none"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      <svg
        ref={ref}
        viewBox="0 0 560 470"
        className="block h-auto w-full transition-transform duration-300 ease-out [transform:perspective(1400px)_rotateY(-12deg)_rotateX(5deg)]"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polygon
          points="40,150 280,28 520,150"
          fill="var(--night-raised)"
          stroke="var(--night-muted)"
          strokeWidth="3"
        />
        <path
          d="M396 92v-40h34v57"
          stroke="var(--night-muted)"
          strokeWidth="3"
        />
        {ROOMS.map((room) => (
          <g key={room.id}>
            <rect
              x={room.x}
              y={room.y}
              width={room.w}
              height={room.h}
              fill={fill(room.id)}
              stroke="var(--night-muted)"
              strokeWidth="2"
              className="transition-[fill] duration-300"
            />
            <path
              d={room.icon}
              stroke={ink(room.id)}
              strokeWidth="3"
              className="transition-[stroke] duration-300"
            />
          </g>
        ))}
        <rect
          x="60"
          y="150"
          width="440"
          height="240"
          stroke="var(--night-muted)"
          strokeWidth="3"
        />
        {/* Garden */}
        <rect
          x="0"
          y="390"
          width="560"
          height="50"
          fill={fill("sodas")}
          stroke="var(--night-muted)"
          strokeWidth="2"
          className="transition-[fill] duration-300"
        />
        <path
          d="M30 390v-34M30 356a16 16 0 1 1 0-32 16 16 0 1 1 0 32M90 408h24M130 420h30M200 410h18"
          stroke={on("sodas") ? "var(--night)" : "var(--night-muted)"}
          strokeWidth="3"
        />
        {/* Van */}
        <g key={pulse} className="animate-van">
          <path
            d="M388 396h74l20 18v20h-94z"
            fill="var(--hivis)"
            stroke="var(--night)"
            strokeWidth="3"
          />
          <path d="M458 402l14 12h-14z" fill="var(--night)" />
          <circle
            cx="410"
            cy="436"
            r="9"
            fill="var(--night)"
            stroke="var(--hivis)"
            strokeWidth="3"
          />
          <circle
            cx="462"
            cy="436"
            r="9"
            fill="var(--night)"
            stroke="var(--hivis)"
            strokeWidth="3"
          />
          <path
            d="M340 410h30M350 422h22"
            stroke={on("sodas") ? "var(--night)" : "var(--hivis)"}
            strokeWidth="3"
          />
        </g>
      </svg>
    </div>
  );
}
