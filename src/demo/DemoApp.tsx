import { useEffect, useState } from 'react';
import { brand } from '../config/brand';
import { Mark } from '../web/art';
import { formatDate } from '../web/ui';
import { CoordinatorView } from './CoordinatorView';
import { DonorView } from './DonorView';
import { RegisterView } from './RegisterView';
import { markRead, skipDays, today, unread, type DemoState } from './engine';
import { DEFAULT_DONOR, createDemo } from './seed';

const COORDINATOR = 'coordinator';
const REGISTER = 'register';

export function DemoApp() {
  const [s, setS] = useState<DemoState>(() => createDemo(Date.now()));
  const [view, setView] = useState<string>(COORDINATOR);
  const update = (f: (x: DemoState) => DemoState) => setS((x) => f(x));
  const isDonor = view !== COORDINATOR && view !== REGISTER;
  const newCount = isDonor ? unread(s, view) : 0;

  useEffect(() => { document.title = `${brand.name} demo (fictional data)`; }, []);
  // Opening a donor's phone reads their notifications.
  useEffect(() => { if (newCount > 0) setS((x) => markRead(x, view)); }, [view, newCount]);

  return (
    <>
      <a href="#demo-main" className="skip-link">Skip to the demo</a>
      <header className="border-b border-charcoal/15 bg-paper">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-5">
          <a href="/" className="flex min-h-11 items-center gap-2 no-underline">
            <Mark size={30} /><span className="font-display text-xl">{brand.name} demo</span>
          </a>
          <a href="/app" className="btn btn-quiet">Back to the app</a>
        </div>
      </header>
      <main id="demo-main" className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-5">
        <p role="note" className="rounded-[12px] bg-plasma-soft p-3 font-semibold">
          Practice demo. Every person, place and request here is fictional. Nothing is saved or sent anywhere, and reloading starts over.
        </p>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label>View as
            <select className="mt-1 block" value={view} onChange={(e) => setView(e.target.value)}>
              <option value={COORDINATOR}>Coordinator</option>
              <option value={REGISTER}>New donor registering</option>
              {s.donors.map((d) => {
                const n = unread(s, d.id);
                return <option key={d.id} value={d.id}>{d.name}{n > 0 ? ` (${n} new)` : ''}</option>;
              })}
            </select>
          </label>
          <button type="button" className="btn btn-quiet" onClick={() => setView(REGISTER)}>Register as a donor</button>
          <button type="button" className="btn btn-quiet" onClick={() => setView(DEFAULT_DONOR)}>See a donor’s phone</button>
          <p className="min-h-11 content-center">Demo date: <strong>{formatDate(today(s))}</strong></p>
          {[30, 90].map((n) => (
            <button key={n} type="button" className="btn btn-quiet" onClick={() => update((x) => skipDays(x, n))}>Skip ahead {n} days</button>
          ))}
          <button type="button" className="btn btn-quiet" onClick={() => { setS(createDemo(Date.now())); setView(COORDINATOR); }}>Reset demo</button>
        </div>

        <div className="mt-6">
          {view === COORDINATOR && <CoordinatorView s={s} update={update} />}
          {view === REGISTER && <RegisterView s={s} onDone={(f, id) => { update(f); setView(id); }} />}
          {isDonor && <DonorView s={s} donorId={view} update={update} />}
        </div>
      </main>
    </>
  );
}
