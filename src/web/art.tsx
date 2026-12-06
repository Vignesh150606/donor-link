/** One family of cut-paper illustrations: flat fills, no outlines, one offset layer. All decorative. */
const DROP = 'M16 3.5C16 3.5 7 14 7 20a9 9 0 0 0 18 0C25 14 16 3.5 16 3.5z';

export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d={DROP} fill="var(--color-crimson)" />
      <rect x="10.2" y="17.2" width="7.6" height="4.6" rx="2.3" fill="none" stroke="var(--color-paper)" strokeWidth="1.6" />
      <rect x="14.2" y="17.2" width="7.6" height="4.6" rx="2.3" fill="none" stroke="var(--color-paper)" strokeWidth="1.6" />
    </svg>
  );
}

export function DropShape({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <path d={DROP} fill="var(--color-crimson)" />
    </svg>
  );
}

/** Two hands passing a drop. */
export function HandsDrop() {
  return (
    <svg viewBox="0 0 360 300" className="h-auto w-full" aria-hidden="true" focusable="false">
      <path d="M40 150c0-70 60-120 140-120s140 50 140 120-60 130-140 130S40 220 40 150z" fill="var(--color-saline)" />
      <g className="paper-cut">
        <path d="M180 62c0 0-50 62-50 98a50 50 0 0 0 100 0c0-36-50-98-50-98z" fill="var(--color-crimson)" />
        <path d="M156 134c8-12 18-24 26-34" stroke="var(--color-paper)" strokeOpacity=".55" strokeWidth="6" strokeLinecap="round" fill="none" />
      </g>
      <g className="paper-cut">
        <path d="M12 236c0-26 20-38 52-38 34 0 64 14 92 22l-8 36c-30 4-62 6-96 2-26-3-40-8-40-22z" fill="var(--color-charcoal)" />
        <path d="M118 216c20-4 44-8 62-2 8 3 8 14 0 16-18 4-44 6-62 4z" fill="var(--color-paper-deep)" />
      </g>
      <g className="paper-cut">
        <path d="M348 236c0-26-20-38-52-38-34 0-64 14-92 22l8 36c30 4 62 6 96 2 26-3 40-8 40-22z" fill="var(--color-crimson-deep)" />
        <path d="M242 216c-20-4-44-8-62-2-8 3-8 14 0 16 18 4 44 6 62 4z" fill="var(--color-plasma)" />
      </g>
    </svg>
  );
}

export function RedCell({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className="paper-cut">
      <circle cx="32" cy="32" r="28" fill="var(--color-crimson)" />
      <ellipse cx="32" cy="32" rx="12" ry="8" fill="var(--color-crimson-deep)" />
    </svg>
  );
}
export function WhiteCell({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className="paper-cut">
      <circle cx="32" cy="32" r="28" fill="var(--color-paper-deep)" />
      <path d="M20 30c0-8 8-12 14-8 6-2 12 4 10 10-2 8-12 8-16 4-6 0-8-2-8-6z" fill="var(--color-charcoal-soft)" />
    </svg>
  );
}
export function Platelets({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className="paper-cut">
      <ellipse cx="22" cy="24" rx="12" ry="6" transform="rotate(-25 22 24)" fill="var(--color-plasma)" />
      <ellipse cx="42" cy="38" rx="12" ry="6" transform="rotate(20 42 38)" fill="var(--color-plasma)" />
      <ellipse cx="24" cy="46" rx="8" ry="4" transform="rotate(-10 24 46)" fill="var(--color-plasma)" />
    </svg>
  );
}
export function Plasma({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className="paper-cut">
      <path d="M6 24c8-8 14-8 22 0s14 8 22 0l8-4v28c-8 6-14 6-22 0s-14-6-22 0l-8 4z" fill="var(--color-plasma)" />
    </svg>
  );
}

/** Campus gate (an arch). */
export function Gate() {
  return (
    <svg viewBox="0 0 120 100" className="h-auto w-28" aria-hidden="true" focusable="false">
      <g className="paper-cut">
        <path d="M16 92V44a44 44 0 0 1 88 0v48h-22V50a22 22 0 0 0-44 0v42z" fill="var(--color-charcoal)" />
        <rect x="8" y="88" width="104" height="8" rx="3" fill="var(--color-charcoal-soft)" />
      </g>
    </svg>
  );
}

/** Phone with a notification dot. */
export function PhoneNote() {
  return (
    <svg viewBox="0 0 80 110" className="h-auto w-20" aria-hidden="true" focusable="false">
      <g className="paper-cut">
        <rect x="10" y="6" width="60" height="98" rx="12" fill="var(--color-charcoal)" />
        <rect x="17" y="18" width="46" height="70" rx="5" fill="var(--color-paper)" />
        <rect x="21" y="26" width="38" height="14" rx="4" fill="var(--color-plasma-soft)" />
        <circle cx="60" cy="14" r="8" fill="var(--color-crimson)" />
      </g>
    </svg>
  );
}

export function Glass() {
  return (
    <svg viewBox="0 0 48 64" className="h-14 w-auto" aria-hidden="true" focusable="false">
      <g className="paper-cut">
        <path d="M8 6h32l-4 52H12z" fill="var(--color-saline)" />
        <path d="M10 28h28l-2 30H12z" fill="var(--color-plasma)" />
      </g>
    </svg>
  );
}
