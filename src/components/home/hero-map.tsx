/**
 * Decorative hero backdrop: an abstract street map behind a soft purple glow.
 * Pure SVG, no client code. Hidden from assistive tech.
 */
export function HeroMap() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <defs>
        <radialGradient id="hero-glow" cx="74%" cy="46%" r="46%">
          <stop offset="0" stopColor="#5c3d8a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#5c3d8a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hero-fade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.25" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.7" />
          <stop offset="1" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <mask id="hero-mask">
          <rect width="1600" height="900" fill="url(#hero-fade)" />
        </mask>
      </defs>

      <rect width="1600" height="900" fill="url(#hero-glow)" />

      <g mask="url(#hero-mask)" fill="none" strokeLinecap="round">
        {/* river */}
        <path
          d="M-40 610 C 240 520, 420 760, 700 660 S 1120 470, 1320 560 S 1560 640, 1660 560"
          stroke="#2b1d40"
          strokeWidth="70"
        />
        {/* main roads */}
        <g stroke="#2a1f3b" strokeWidth="16">
          <path d="M-20 250 L 520 190 L 980 300 L 1640 210" />
          <path d="M380 -20 L 470 330 L 400 920" />
          <path d="M930 -20 L 900 420 L 1040 920" />
          <path d="M1330 -20 L 1290 380 L 1420 920" />
          <path d="M-20 820 L 620 790 L 1640 860" />
        </g>
        {/* side streets */}
        <g stroke="#241a33" strokeWidth="7">
          <path d="M120 -20 L 170 920" />
          <path d="M650 -20 L 690 920" />
          <path d="M1130 -20 L 1160 920" />
          <path d="M1500 -20 L 1540 920" />
          <path d="M-20 90 L 1640 60" />
          <path d="M-20 420 L 1640 440" />
          <path d="M470 330 L 900 420 L 1290 380" />
          <path d="M-20 700 L 400 650" />
          <path d="M1040 700 L 1640 730" />
        </g>
      </g>
    </svg>
  );
}
