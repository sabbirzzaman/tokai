/** The gate as a drawing, the same shape the city has. Decoration only. */
export function GateArt({ className }: { className?: string }) {
  return (
    <svg viewBox="-26 -29 52 46" className={className} aria-hidden>
      <defs>
        <radialGradient id="gate-light">
          <stop offset="0" stopColor="#ff4a9b" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#ff4a9b" stopOpacity="0.22" />
          <stop offset="1" stopColor="#ff4a9b" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="0" cy="-5" rx="26" ry="21" fill="url(#gate-light)" />
      {[-1, 1].map((side) => (
        <g key={side}>
          <rect x={side * 11.4 - 1.4} y="-20.5" width="2.8" height="20.5" fill="#f1f2ff" />
          <rect x={side > 0 ? 11.8 : -12.8} y="-20.5" width="1" height="20.5" fill="#8f92c9" />
          <rect x={side > 0 ? 10 : -10.3} y="-12.5" width="0.3" height="12.5" fill="#ff9ac8" />
          <rect x={side * 11.4 - 1.9} y="-1.3" width="3.8" height="1.3" fill="#23244a" />
        </g>
      ))}
      <rect x="-15.6" y="-14.8" width="31.2" height="2.4" fill="#ff7426" />
      <rect x="-15.6" y="-14.8" width="31.2" height="0.3" fill="#ffb585" />
      <path d="M-19.6 -25.4Q0 -20.2 19.6 -25.4L18 -21.6Q0 -17.4 -18 -21.6Z" fill="#3558ff" />
      <path d="M-19.4 -25.3Q0 -20.1 19.4 -25.3" fill="none" stroke="#9deeff" strokeWidth="0.35" />
    </svg>
  );
}
