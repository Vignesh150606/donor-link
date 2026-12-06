import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { Fact } from '../content/awareness';
import type { BloodGroup } from '../domain';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** True once the element has entered the viewport (and stays true). */
export function useInView<T extends Element>(): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 2027-03-06 -> 6 Mar 2027 (no Intl, so it can never shift a day with a time zone). */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y}`;
}

export function groupLabel(g: BloodGroup): string {
  return g.replace('+', ' positive').replace('-', ' negative');
}
/** Typographic minus for display; screen readers get groupLabel via aria-label. */
export function groupText(g: BloodGroup): string {
  return g.replace('-', '−');
}

export function GroupChip({ group, strong = false }: { group: BloodGroup; strong?: boolean }) {
  return (
    <span
      aria-label={groupLabel(group)}
      className={`inline-flex min-w-12 items-center justify-center rounded-full px-3 py-1 font-semibold tabular-nums ${
        strong ? 'border-2 border-crimson bg-paper text-crimson' : 'border-2 border-transparent bg-plasma-soft text-charcoal'
      }`}
    >
      {groupText(group)}
    </span>
  );
}

/** Shows where a fact comes from, straight from the content data. */
export function SourceLine({ item, className = '' }: { item: Fact; className?: string }) {
  return (
    <div className={`text-sm leading-snug text-charcoal-soft ${className}`}>
      {item.note && <p className="mt-1">{item.note}</p>}
      {item.formula && (
        <details className="mt-1">
          <summary className="inline-block min-h-6 cursor-pointer underline underline-offset-2">How we worked this out</summary>
          <p className="mt-1">{item.formula}</p>
        </details>
      )}
      {item.status !== 'own' && (
        <p className="mt-1">
          Source:{' '}
          {item.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && '; '}
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{s.name}</a>
            </span>
          ))}
          . Checked {formatDate(item.lastVerified)}.
        </p>
      )}
      {item.status === 'secondary' && (
        <p className="mt-1 font-semibold">Based on a summary of the official guideline. A doctor still needs to confirm this.</p>
      )}
    </div>
  );
}

export function Section({
  id, title, lead, children,
}: { id: string; title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="sec">
      <span className="marker" aria-hidden="true" />
      <h2 id={`${id}-h`} className="h2 measure">{title}</h2>
      {lead && <p className="measure mt-4 text-charcoal-soft">{lead}</p>}
      <div className="mt-10">{children}</div>
    </section>
  );
}
