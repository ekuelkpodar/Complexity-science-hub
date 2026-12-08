/** Wordmark glyph: a small node-link motif. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className ?? "size-7"} aria-hidden>
      <g stroke="#89C8CE" strokeWidth="1.3" fill="none" opacity="0.8">
        <path d="M16 6 L7 14 L11 25 L22 24 L26 12 Z" />
        <path d="M16 6 L16 16 L7 14 M16 16 L22 24 M16 16 L26 12 M16 16 L11 25" />
      </g>
      <g fill="#B8E39B">
        <circle cx="16" cy="16" r="3.2" />
        <circle cx="16" cy="6" r="2" />
        <circle cx="7" cy="14" r="2" />
        <circle cx="11" cy="25" r="2" />
        <circle cx="22" cy="24" r="2" />
        <circle cx="26" cy="12" r="2" />
      </g>
    </svg>
  );
}
