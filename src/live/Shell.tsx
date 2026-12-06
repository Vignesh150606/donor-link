import { useEffect, useState, type ReactNode } from 'react';
import { brand } from '../config/brand';
import { routes } from '../config/routes';
import { Mark } from '../web/art';
import { ApiError, api } from './api';

export const panel = 'rounded-[20px] border-2 border-charcoal/20 bg-paper-deep p-4 sm:p-6';

export function Shell({ title, children, nav }: { title: string; children: ReactNode; nav?: ReactNode }) {
  useEffect(() => { document.title = `${title} | ${brand.name}`; }, [title]);
  return (
    <>
      <a href="#live-main" className="skip-link">Skip to the content</a>
      <header className="border-b border-charcoal/15 bg-paper">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-5">
          <a href="/" className="flex min-h-11 items-center gap-2 no-underline"><Mark size={30} /><span className="font-display text-xl">{brand.name}</span></a>
          <nav aria-label="Site" className="flex items-center gap-2">
            <a href={routes.demo} className="btn btn-quiet">Practice demo</a>
            <a href="/" className="btn btn-quiet">Home</a>
          </nav>
        </div>
        {nav}
      </header>
      <main id="live-main" className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-5">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 text-sm sm:px-5"><a href={routes.privacy}>Privacy</a></footer>
    </>
  );
}

/** Shown when the live app is down, switched off, or over the free quota. The awareness site and demo still work. */
export function Busy({ error }: { error?: ApiError }) {
  return (
    <section role="alert" className={`${panel} max-w-2xl`}>
      <h1 className="h3">The live app is busy or switched off</h1>
      <p className="mt-2">{error?.code === 'live_off' ? error.message : 'It cannot take requests right now. Please try again in a little while.'}</p>
      <p className="mt-2">Everything that teaches about blood still works, and so does the practice demo.</p>
      <p className="mt-4 flex flex-wrap gap-2"><a className="btn btn-primary" href={routes.demo}>Try the practice demo</a><a className="btn btn-quiet" href="/">Read about blood donation</a></p>
    </section>
  );
}

/** Loads data once and again whenever `refresh` is called (after actions, on focus, or from a button). */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (path === null) return;
    let live = true;
    api<T>('GET', path).then((d) => { if (live) { setData(d); setError(null); } }).catch((e: ApiError) => { if (live) setError(e); });
    return () => { live = false; };
  }, [path, tick]);
  useEffect(() => {
    const again = () => setTick((t) => t + 1);
    window.addEventListener('focus', again);
    return () => window.removeEventListener('focus', again);
  }, []);
  return { data, error, refresh: () => setTick((t) => t + 1) };
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block">{label}{children}</label>;
}
