import { useId, useMemo, useState } from 'react';
import {
  aftercare, checkExtras, checks, dizzy, donationDay, donationDayExtra, faqs, helps, myths,
  ownPromises, usedSources, waitReasons, type MythGroup,
} from '../content/awareness';
import { rules } from '../config/rules';
import { routes } from '../config/routes';
import { brand } from '../config/brand';
import { daysBetween, istDate, nextEligibleDate, validateLastDonation, type Sex } from '../domain';
import { Gate, Glass, Mark, PhoneNote } from './art';
import { formatDate, Section, SourceLine } from './ui';

// ------------------------------------------------------------------ Can I donate?
const SEX_LABEL: Record<Sex, string> = { male: 'Man', female: 'Woman', unspecified: 'Prefer not to say' };

function DateCalculator() {
  const id = useId();
  const today = istDate(new Date());
  const [date, setDate] = useState('');
  const [sex, setSex] = useState<Sex>('male');
  const problem = date ? validateLastDonation(date, today) : null;
  const next = date && !problem ? nextEligibleDate(date, sex) : null;
  const wait = next ? daysBetween(today, next) : 0;
  return (
    <div className="mt-8 rounded-[20px] bg-paper p-5 sm:p-6">
      <h3 className="h3">When can I donate next?</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-d`} className="block font-semibold">Date of your last whole blood donation</label>
          <input id={`${id}-d`} type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full" aria-describedby={`${id}-help`} aria-invalid={!!problem} />
          <p id={`${id}-help`} className="mt-1 text-sm text-charcoal-soft">Leave it empty if you have never donated.</p>
        </div>
        <div>
          <label htmlFor={`${id}-s`} className="block font-semibold">Sex, for the waiting period only</label>
          <select id={`${id}-s`} value={sex} onChange={(e) => setSex(e.target.value as Sex)} className="mt-1 w-full">
            {(Object.keys(SEX_LABEL) as Sex[]).map((s) => <option key={s} value={s}>{SEX_LABEL[s]}</option>)}
          </select>
          <p className="mt-1 text-sm text-charcoal-soft">Men wait a little less than women. “Prefer not to say” uses the longer wait.</p>
        </div>
      </div>
      <div className="mt-5 min-h-16" aria-live="polite">
        {problem && <p role="alert" className="font-semibold text-ink-deep">That date is {problem === 'future' ? 'in the future' : 'not a real date'}. Enter the day you actually donated.</p>}
        {next && wait <= 0 && <p className="text-xl font-semibold">Your waiting period is over. You can donate now, if you pass the checks on the day.</p>}
        {next && wait > 0 && (
          <p className="text-xl font-semibold">You can donate again from <span className="text-ink">{formatDate(next)}</span> <span className="font-normal text-charcoal-soft">({wait} day{wait === 1 ? '' : 's'} from today)</span>.</p>
        )}
        {!date && <p className="text-charcoal-soft">Enter a date to see your next date.</p>}
      </div>
      <p className="mt-3 text-sm text-charcoal-soft">Nothing you enter here is saved or sent anywhere.</p>
      {checkExtras.map((e) => <SourceLine key={e.id} item={e} className="mt-2" />)}
    </div>
  );
}

export function SelfCheck() {
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const all = checks.every((c) => ticked[c.key]);
  const count = checks.filter((c) => ticked[c.key]).length;
  return (
    <Section
      id="check"
      title="Can I donate?"
      lead={<>A quick, private check. This is general guidance; the blood bank’s doctor decides. See <a className="prose-link" href="#wait">reasons you may be asked to wait</a>.</>}
    >
      <div className="rounded-[20px] bg-saline p-5 sm:p-8">
        <fieldset>
          <legend className="font-semibold">Tick what is true for you today</legend>
          <ul className="mt-3 space-y-3">
            {checks.map((c) => (
              <li key={c.id}>
                <label className="flex min-h-11 cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={!!ticked[c.key]} onChange={(e) => setTicked({ ...ticked, [c.key]: e.target.checked })} className="mt-1" />
                  <span>
                    {c.key === 'weight' ? `I weigh at least ${rules.minWeightKg} kg.` : c.text}
                    <SourceLine item={c} />
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <p className="mt-5 text-lg font-semibold" aria-live="polite">
          {all ? 'Good news: nothing here stops you. Pick a date below, then check in at a blood bank.' : `${count} of ${checks.length} ticked. Not ticking one does not mean never: it may just mean “not today”.`}
        </p>
        <DateCalculator />
      </div>

      <details id="wait" className="measure mt-8 scroll-mt-24">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">Reasons you may be asked to wait</summary>
        <p className="mt-3 text-charcoal-soft">These are examples, not a full list. They are information only: DonorLink never decides this for you. If you are unsure, ask the doctor at the blood bank.</p>
        <dl className="mt-4 space-y-5">
          {waitReasons.map((w) => (
            <div key={w.id}>
              <dt className="font-semibold">{w.reason}</dt>
              <dd className="mt-0.5">{w.text}<SourceLine item={w} /></dd>
            </div>
          ))}
        </dl>
      </details>
    </Section>
  );
}

// ------------------------------------------------------------------ Donation day
export function DonationDay() {
  return (
    <Section id="day" title="What happens on donation day" lead="Nothing mysterious. You can ask questions at every step.">
      <ol className="space-y-9">
        {donationDay.map((s, i) => (
          <li key={s.id} className="grid grid-cols-[2.75rem_1fr] gap-4">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-ink font-display text-xl text-white" aria-hidden="true">{i + 1}</span>
            <div>
              <h3 className="h3">{s.title}</h3>
              <p className="measure mt-1">{s.text}</p>
              <SourceLine item={s} />
            </div>
          </li>
        ))}
      </ol>
      <div className="measure mt-10 space-y-6 border-l-4 border-plasma pl-5">
        {donationDayExtra.map((e) => <div key={e.id}><p>{e.text}</p><SourceLine item={e} /></div>)}
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ Myths and facts
const GROUPS: { key: MythGroup | 'all'; label: string }[] = [
  { key: 'all', label: 'All' }, { key: 'health', label: 'Health' }, { key: 'process', label: 'Process' }, { key: 'who', label: 'Who can donate' },
];

export function Myths() {
  const [filter, setFilter] = useState<MythGroup | 'all'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => myths.filter((m) => filter === 'all' || m.group === filter), [filter]);
  const page = typeof window === 'undefined' ? '' : `${window.location.origin}/#myths`;
  return (
    <Section id="myths" title="Myths and facts" lead="Tap a myth to see what is actually true.">
      <div role="group" aria-label="Filter myths" className="flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <button key={g.key} type="button" aria-pressed={filter === g.key} onClick={() => { setFilter(g.key); setOpen(null); }}
            className={`chip border-2 border-charcoal ${filter === g.key ? 'bg-charcoal text-paper' : 'bg-transparent'}`}>
            {g.label}
          </button>
        ))}
      </div>
      <ul className="mt-6 divide-y divide-charcoal/15 border-y border-charcoal/15">
        {list.map((m) => {
          const isOpen = open === m.id;
          const panel = `${m.id}-panel`;
          const share = `https://wa.me/?text=${encodeURIComponent(`Myth: ${m.myth}\nFact: ${m.text}\n${page}`)}`;
          return (
            <li key={m.id}>
              <h3 className="m-0">
                <button type="button" aria-expanded={isOpen} aria-controls={panel} onClick={() => setOpen(isOpen ? null : m.id)}
                  className="flex min-h-14 w-full cursor-pointer items-start justify-between gap-4 bg-transparent py-4 text-left">
                  <span className="font-display text-[clamp(1.25rem,1.1rem+0.7vw,1.5rem)] leading-snug">{m.myth}</span>
                  <span aria-hidden="true" className="mt-1 flex-none text-sm font-semibold text-ink">{isOpen ? 'Hide' : 'Fact'}</span>
                </button>
              </h3>
              <div id={panel} role="region" aria-label={`Fact: ${m.myth}`} className="expand" data-open={isOpen}>
                <div>
                  <div className="pb-6">
                    <p className="measure"><strong>Fact: </strong>{m.text}</p>
                    <SourceLine item={m} />
                    <a className="btn btn-quiet mt-3" href={share} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

// ------------------------------------------------------------------ After you donate
export function After() {
  return (
    <Section id="after" title="After you donate" lead="A few simple habits help you feel good the same day.">
      <div className="grid gap-10 md:grid-cols-[1.2fr_0.8fr]">
        <ul className="space-y-7">
          {aftercare.map((a) => (
            <li key={a.id}>
              <h3 className="h3">{a.title}</h3>
              <p className="measure mt-1">{a.text}</p>
              <SourceLine item={a} />
            </li>
          ))}
        </ul>
        <div className="h-fit rounded-[20px] bg-plasma-soft p-5 sm:p-6">
          <Glass />
          <h3 className="h3 mt-3">If something feels wrong</h3>
          <ul className="mt-3 space-y-5">
            {dizzy.map((d) => <li key={d.id}>{d.text}<SourceLine item={d} /></li>)}
          </ul>
          <p className="mt-5 font-semibold">Your next date: use <a className="prose-link" href={routes.check}>the calculator</a>.</p>
        </div>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ Who your blood helps
export function Helps() {
  return (
    <Section id="helps" title="Who your blood helps" lead="No names and no faces here. These are the kinds of care that depend on donors.">
      <ul className="measure space-y-8">
        {helps.map((h) => (
          <li key={h.id}>
            <h3 className="h3">{h.title}</h3>
            <p className="mt-1">{h.text}</p>
            <SourceLine item={h} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ------------------------------------------------------------------ How DonorLink works
export function How() {
  return (
    <Section id="how" title={`How ${brand.name} works on campus`} lead="When someone needs blood, coordinators can find people who are eligible, nearby and willing. And only those people.">
      <div className="grid items-start gap-10 md:grid-cols-[1.1fr_0.9fr]">
        <ol className="space-y-6">
          {ownPromises.map((p, i) => (
            <li key={p.id} className="grid grid-cols-[2.75rem_1fr] gap-4">
              <span className="grid h-11 w-11 place-items-center rounded-full border-2 border-ink font-display text-xl text-ink" aria-hidden="true">{i + 1}</span>
              <p className="pt-2">{p.text}</p>
            </li>
          ))}
        </ol>
        <div className="flex items-end gap-6 rounded-[20px] bg-paper-deep p-6" aria-hidden="true">
          <Gate /><PhoneNote />
        </div>
      </div>
      <div className="measure mt-10 rounded-[20px] border-2 border-charcoal p-5 sm:p-6">
        <h3 className="h3">Our privacy promise</h3>
        <p className="mt-2">Only coordinators see your details. We never contact you during your waiting period. You can delete everything, any time.</p>
        <p className="mt-4 font-semibold">Registration is open.</p>
        <p className="mt-1 text-charcoal-soft">DonorLink is a student project. Register with your Google account, or try the practice demo first: every person in it is fictional.</p>
        <p className="mt-4 flex flex-wrap gap-3"><a className="btn btn-primary" href={routes.register}>Register as a donor</a><a className="btn btn-quiet" href={routes.demo}>Try the demo</a></p>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ FAQ
export function Faq() {
  return (
    <Section id="faq" title="Questions people ask" lead="If your question is about your own health, ask the doctor at the blood bank.">
      <div className="divide-y divide-charcoal/15 border-y border-charcoal/15">
        {faqs.map((q) => (
          <details key={q.id} className="group">
            <summary className="flex min-h-14 items-center justify-between gap-4 py-3">
              <h3 className="m-0 text-lg font-semibold leading-snug">{q.question}</h3>
              <span aria-hidden="true" className="flex-none text-ink group-open:rotate-180">▾</span>
            </summary>
            <div className="measure pb-5">
              <p>{q.text}</p>
              <SourceLine item={q} />
            </div>
          </details>
        ))}
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ Footer
export function Footer() {
  const sources = usedSources();
  return (
    <footer className="on-dark mt-24 bg-charcoal text-paper">
      <div className="mx-auto max-w-6xl px-5 py-16">
        <div className="flex flex-wrap items-center gap-4">
          <Mark size={40} />
          <p className="font-display text-3xl">{brand.name}</p>
        </div>
        <p className="mt-2 text-xl">{brand.tagline}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a className="btn btn-primary !bg-paper !text-charcoal" href={routes.register}>Register</a>
          <a className="btn btn-quiet" href={routes.check}>Can I donate?</a>
          <a className="btn btn-quiet" href={routes.demo}>Try the demo</a>
        </div>

        <h2 className="mt-14 font-display text-2xl">Sources</h2>
        <p className="mt-1 max-w-[62ch] text-paper/80">Every fact on this page links to the pages below. We last read them on the dates shown.</p>
        <ul className="mt-4 grid gap-x-10 gap-y-2 text-sm md:grid-cols-2">
          {sources.map(({ source, lastVerified }) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{source.name}</a>
              <span className="text-paper/70">, checked {formatDate(lastVerified)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-12 max-w-[70ch] space-y-3 text-sm text-paper/85">
          <p><strong>Medical disclaimer.</strong> This is general guidance, not medical advice. The blood bank’s doctor decides who can donate. Where sources disagree, we show the safer or wider range.</p>
          <p>Medical wording to be reviewed by a doctor or blood bank officer before any real launch.</p>
          <p>{brand.name} is a student project. Any donors, requests and numbers in the demo will be fictional.</p>
        </div>
      </div>
    </footer>
  );
}
