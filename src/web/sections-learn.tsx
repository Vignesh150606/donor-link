import { useEffect, useState } from 'react';
import { blood101, components, statFigures, stats } from '../content/awareness';
import { routes } from '../config/routes';
import { secondsPerUnit } from '../config/rules';
import { BLOOD_GROUPS, compatibleDonorGroups, compatibleRecipientGroups, type BloodGroup } from '../domain';
import { HandsDrop, Platelets, Plasma, RedCell, WhiteCell } from './art';
import { GroupChip, groupLabel, groupText, Section, SourceLine, useInView, useReducedMotion } from './ui';

function UnitsClock() {
  const reduced = useReducedMotion();
  const [units, setUnits] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const start = performance.now();
    const id = window.setInterval(() => setUnits(Math.floor((performance.now() - start) / 1000 / secondsPerUnit)), 500);
    return () => window.clearInterval(id);
  }, [reduced]);
  if (reduced) return <p className="mt-6 text-charcoal-soft">About one unit of blood is needed every two seconds.</p>;
  return (
    <p className="mt-6 flex items-baseline gap-3 text-charcoal-soft">
      <span aria-hidden="true" className="font-display text-4xl tabular-nums text-crimson">{units}</span>
      <span>
        <span className="sr-only-text">About one unit of blood is needed every two seconds. </span>
        units of blood needed in India since you opened this page (an estimate)
      </span>
    </p>
  );
}

export function Hero() {
  const need = stats[0]!;
  const clock = stats[1]!;
  return (
    <section aria-labelledby="hero-h" className="sec !pt-12 md:!pt-20">
      <span className="marker !top-[3.6rem] md:!top-[6.1rem]" aria-hidden="true" />
      <div className="grid items-center gap-10 md:grid-cols-[1.15fr_0.85fr]">
        <div>
          <h1 id="hero-h" className="font-display text-[clamp(2.5rem,1.4rem+5vw,4.25rem)] leading-[1.06] text-balance">
            {need.text}
          </h1>
          <p className="mt-5 text-[clamp(1.25rem,1.1rem+0.8vw,1.5rem)] leading-snug">{clock.text} Someone on campus could be one of the people who help.</p>
          <UnitsClock />
          <div className="mt-8 flex flex-wrap gap-3">
            <a className="btn btn-primary" href={routes.check}>Can I donate?</a>
            <a className="btn btn-quiet" href={routes.register}>Register as a donor</a>
          </div>
          <div className="mt-6 max-w-[56ch]">
            <SourceLine item={need} />
            <SourceLine item={clock} />
          </div>
        </div>
        <div className="mx-auto w-full max-w-md"><HandsDrop /></div>
      </div>
    </section>
  );
}

function Counter({ value, decimals }: { value: number; decimals: number }) {
  const reduced = useReducedMotion();
  const [ref, seen] = useInView<HTMLSpanElement>();
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (reduced || !seen) return;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 1100);
      setShown(value * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    setShown(0);
    raf = requestAnimationFrame(tick);
    // If animation frames are throttled (background tab), still land on the sourced figure.
    const done = window.setTimeout(() => setShown(value), 1400);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(done); };
  }, [reduced, seen, value]);
  return <span ref={ref} className="tabular-nums">{shown.toFixed(decimals)}</span>;
}

export function Why() {
  return (
    <Section id="why" title="Why it matters" lead="Blood cannot be stored for long, so hospitals depend on people giving all year round.">
      <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
        {statFigures.map((fig) => {
          const item = stats.find((s) => s.id === fig.id)!;
          return (
            <li key={fig.id}>
              <p className="font-display text-[clamp(2.75rem,2rem+3vw,4rem)] leading-none text-crimson">
                <Counter value={fig.value} decimals={fig.decimals} />
              </p>
              <p className="mt-2 font-semibold">{fig.label}</p>
              <p className="mt-2 max-w-[44ch]">{item.text}</p>
              <SourceLine item={item} />
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

const ART = [RedCell, WhiteCell, Platelets, Plasma];

export function Blood101() {
  return (
    <Section id="blood" title="Blood 101" lead="Blood is a living mix of four parts. Each does a different job.">
      <ul className="grid gap-8 sm:grid-cols-2">
        {components.map((c, i) => {
          const Art = ART[i]!;
          return (
            <li key={c.id} className="flex gap-4">
              <div className="mt-1 flex-none"><Art /></div>
              <div>
                <h3 className="h3">{c.name}</h3>
                <p className="mt-1">{c.text}</p>
                <SourceLine item={c} />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="measure mt-12 space-y-8">
        {blood101.map((b) => (
          <div key={b.id}>
            <p>{b.text}</p>
            <SourceLine item={b} />
          </div>
        ))}
      </div>
    </Section>
  );
}

export function Explorer() {
  const [group, setGroup] = useState<BloodGroup>('O+');
  const giveTo = compatibleRecipientGroups(group);
  const receiveFrom = compatibleDonorGroups(group);
  return (
    <Section
      id="explorer"
      title="Blood group explorer"
      lead="Pick a group to see who it can give red cells to, and who it can receive from."
    >
      <div className="rounded-[20px] bg-saline p-5 sm:p-8">
        <fieldset>
          <legend className="font-semibold">Your blood group</legend>
          <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3">
            {BLOOD_GROUPS.map((g) => (
              <label key={g} className="relative">
                <input
                  type="radio" name="group" value={g} checked={group === g}
                  onChange={() => setGroup(g)} aria-label={groupLabel(g)}
                  className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-[12px] opacity-0"
                />
                <span className="flex min-h-14 items-center justify-center rounded-[12px] border-2 border-charcoal bg-paper text-xl font-bold tabular-nums peer-checked:border-crimson peer-checked:bg-crimson peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-charcoal">
                  {groupText(g)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-8 grid gap-6 md:grid-cols-2" aria-live="polite">
          <div>
            <h3 className="h3">{groupText(group)} can receive from</h3>
            <p className="sr-only-text">{groupLabel(group)} can receive red cells from {receiveFrom.map(groupLabel).join(', ')}.</p>
            <ul className="mt-3 flex flex-wrap gap-2" aria-hidden="true">
              {receiveFrom.map((g) => <li key={g}><GroupChip group={g} strong={g === group} /></li>)}
            </ul>
          </div>
          <div>
            <h3 className="h3">{groupText(group)} can give to</h3>
            <p className="sr-only-text">{groupLabel(group)} can give red cells to {giveTo.map(groupLabel).join(', ')}.</p>
            <ul className="mt-3 flex flex-wrap gap-2" aria-hidden="true">
              {giveTo.map((g) => <li key={g}><GroupChip group={g} strong={g === group} /></li>)}
            </ul>
          </div>
        </div>
        <p className="mt-6 text-sm text-charcoal-soft">
          This is for red cell donation. The blood bank does the final matching.
        </p>
        <details className="mt-4">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">What if I don’t know my group?</summary>
          {(() => {
            const find = blood101.find((b) => b.id === 'b101.find');
            return find ? (
              <>
                <p className="measure mt-2">{find.text} Until then, you can still read, check your next date and register as “I don’t know yet”.</p>
                <SourceLine item={find} />
              </>
            ) : null;
          })()}
        </details>
      </div>
    </Section>
  );
}
