import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { DropShape } from './art';
import { useReducedMotion } from './ui';

/**
 * The one scroll-driven moment: a red (blood) line fills down the page and a drop rides its end.
 * Reduced motion: the line is fully drawn.
 */
export function Thread({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const set = (p: number) => el.style.setProperty('--p', String(p));
    if (reduced) { set(1); return; }
    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      set(Math.min(1, Math.max(0, (window.innerHeight * 0.6 - rect.top) / rect.height)));
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [reduced]);

  return (
    <div ref={ref} className="relative mx-auto max-w-6xl px-5" style={{ '--p': 0 } as CSSProperties}>
      <div className="relative">
        <div className="thread-track" aria-hidden="true" />
        <div className="thread-fill" aria-hidden="true" />
        <span className="thread-drop" aria-hidden="true" style={{ top: 'calc(var(--p) * 100%)' }}>
          <DropShape className="h-full w-full" />
        </span>
        {children}
      </div>
    </div>
  );
}
