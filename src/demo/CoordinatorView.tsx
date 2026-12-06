import { useMemo, useState } from 'react';
import { BLOOD_GROUPS, status, type BloodGroup, type Urgency } from '../domain';
import { GroupChip, formatDate } from '../web/ui';
import { closeRequest, markDonated, rankFor, sendRequest, today, validateRequest, type DemoState, type RequestInput } from './engine';
import { AREAS } from './seed';
import { StatusChip, panel, statusText } from './parts';

type Update = (f: (s: DemoState) => DemoState) => void;

const URGENCY: Record<Urgency, string> = { routine: 'Routine', urgent: 'Urgent', critical: 'Critical' };

function Ready({ s }: { s: DemoState }) {
  const day = today(s);
  const counts = useMemo(() => {
    const c = Object.fromEntries(BLOOD_GROUPS.map((g) => [g, 0])) as Record<BloodGroup, number>;
    for (const d of s.donors) {
      if (d.state === 'active' && d.consentContact && d.bloodGroup && ['eligible', 'never_donated'].includes(status(d, day).kind)) c[d.bloodGroup]++;
    }
    return c;
  }, [s.donors, day]);
  return (
    <section aria-labelledby="ready-h" className={panel}>
      <h2 id="ready-h" className="h3">Ready to be asked today</h2>
      <p className="mt-1 text-sm text-charcoal-soft">Donors of each exact group who are eligible and agreed to be contacted. Compatible groups are added when you build a request.</p>
      <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
        {BLOOD_GROUPS.map((g) => (
          <li key={g} className="rounded-[12px] bg-paper p-2 text-center">
            <GroupChip group={g} />
            <p className="mt-1 text-xl font-semibold tabular-nums">{counts[g]}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NewRequest({ s, update }: { s: DemoState; update: Update }) {
  const [form, setForm] = useState<RequestInput>({ groupNeeded: 'B+', units: 2, urgency: 'routine', place: 'Hostel A', contactName: 'Coordinator (fictional)', note: '' });
  const [critical, setCritical] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState('');
  const confirmed = form.urgency === 'critical' && critical;
  const rank = useMemo(() => rankFor(s, form, confirmed), [s, form, confirmed]);
  const name = (id: string) => s.donors.find((d) => d.id === id)!;
  const problem = validateRequest(form);
  const chosen = rank.ranked.filter((r) => picked.has(r.id)).map((r) => r.id);
  const capped = rank.blocked.filter((b) => b.reason === 'contact_cap').length;
  const set = <K extends keyof RequestInput>(k: K, v: RequestInput[K]) => { setForm({ ...form, [k]: v }); setMessage(''); };

  const toggle = (id: string) => {
    const n = new Set(picked);
    if (n.has(id)) n.delete(id); else n.add(id);
    setPicked(n);
  };

  function send() {
    const res = sendRequest(s, form, chosen, confirmed);
    update(() => res.state);
    setPicked(new Set());
    setMessage(`Request sent to ${res.sent.length} donor${res.sent.length === 1 ? '' : 's'}. Each phone shows only “Blood request: tap to view”. Choose a donor in “View as” to see it.`);
  }

  return (
    <section aria-labelledby="new-h" className={panel}>
      <h2 id="new-h" className="h3">New request</h2>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
        <label>Blood group needed
          <select className="mt-1 w-full" value={form.groupNeeded} onChange={(e) => set('groupNeeded', e.target.value as BloodGroup)}>
            {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label>Units
          <input className="mt-1 w-full" type="number" min={1} max={10} value={form.units} onChange={(e) => set('units', Number(e.target.value))} />
        </label>
        <label>Urgency
          <select className="mt-1 w-full" value={form.urgency} onChange={(e) => { set('urgency', e.target.value as Urgency); setCritical(false); }}>
            {(Object.keys(URGENCY) as Urgency[]).map((u) => <option key={u} value={u}>{URGENCY[u]}</option>)}
          </select>
        </label>
        <label>Place
          <input type="text" className="mt-1 w-full" list="areas" maxLength={60} value={form.place} onChange={(e) => set('place', e.target.value)} />
          <datalist id="areas">{AREAS.map((a) => <option key={a} value={a} />)}</datalist>
        </label>
        <label>Contact name
          <input type="text" className="mt-1 w-full" maxLength={60} value={form.contactName} onChange={(e) => set('contactName', e.target.value)} />
        </label>
        <label>Note ({140 - form.note.length} characters left)
          <input type="text" className="mt-1 w-full" maxLength={140} value={form.note} onChange={(e) => set('note', e.target.value)} />
        </label>
        {form.urgency === 'critical' && (
          <label className="flex items-start gap-2 sm:col-span-2">
            <input type="checkbox" className="mt-1" checked={critical} onChange={(e) => setCritical(e.target.checked)} />
            <span>I confirm this is critical. Allow asking donors who were asked in the last 72 hours. Donors in their waiting time are never asked.</span>
          </label>
        )}
      </form>
      {problem && <p role="alert" className="mt-3 font-semibold">{problem}</p>}

      <h3 className="h3" style={{ marginTop: "1.5rem" }}>Who can be asked ({rank.ranked.length})</h3>
      <p className="mt-1 text-sm text-charcoal-soft">Best match first: exact group, then same area, then asked least recently, then longest since last donation.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn btn-quiet" onClick={() => setPicked(new Set(rank.ranked.slice(0, Math.max(form.units * 3, 1)).map((r) => r.id)))}>Select the top {Math.max(form.units * 3, 1)}</button>
        <button type="button" className="btn btn-quiet" onClick={() => setPicked(new Set())}>Clear selection</button>
      </div>
      {rank.ranked.length === 0 && <p className="mt-3">Nobody can be asked for this request right now.</p>}
      <ol className="mt-3 grid gap-2">
        {rank.ranked.map((r) => {
          const d = name(r.id);
          return (
            <li key={r.id} className="rounded-[12px] bg-paper p-3">
              <label className="flex min-h-11 items-start gap-3">
                <input type="checkbox" className="mt-1.5" checked={picked.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${d.name}`} />
                <span>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tabular-nums">{r.rank}.</span> <span className="font-semibold">{d.name}</span>
                    {d.bloodGroup && <GroupChip group={d.bloodGroup} strong={r.exactGroup} />}
                    <span className="text-sm">{r.pushReachable ? 'Push notification' : 'No push: call or WhatsApp'}</span>
                  </span>
                  <span className="block text-sm text-charcoal-soft">{r.reasons.join('. ')}.</span>
                </span>
              </label>
            </li>
          );
        })}
      </ol>
      {capped > 0 && <p className="mt-3 text-sm">{capped} compatible donor{capped === 1 ? ' was' : 's were'} asked in the last 72 hours and {capped === 1 ? 'is' : 'are'} left out.</p>}

      {rank.notAvailable.length > 0 && (
        <>
          <h3 className="h3" style={{ marginTop: "1.5rem" }}>Not available ({rank.notAvailable.length})</h3>
          <p className="mt-1 text-sm text-charcoal-soft">Compatible, but in their waiting time or away. They cannot be selected and cannot be sent a request.</p>
          <ul className="mt-2 grid gap-2">
            {rank.notAvailable.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center gap-2 rounded-[12px] border border-charcoal/20 p-3 text-charcoal-soft">
                <span>{name(n.id).name}</span>
                {name(n.id).bloodGroup && <GroupChip group={name(n.id).bloodGroup!} />}
                <StatusChip status={n.status} />
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" disabled={!!problem || chosen.length === 0} onClick={send}>
          Send to {chosen.length} donor{chosen.length === 1 ? '' : 's'}
        </button>
        {chosen.length === 0 && !problem && <span className="text-sm">Select at least one donor.</span>}
      </div>
      <p role="status" className="mt-3 font-semibold">{message}</p>
    </section>
  );
}

function Requests({ s, update }: { s: DemoState; update: Update }) {
  const list = s.requests.slice().reverse();
  if (list.length === 0) {
    return (
      <section aria-labelledby="req-h" className={panel}>
        <h2 id="req-h" className="h3">Requests</h2>
        <p className="mt-2">No requests yet. Build one above and send it.</p>
      </section>
    );
  }
  return (
    <section aria-labelledby="req-h" className={panel}>
      <h2 id="req-h" className="h3">Requests</h2>
      <ul className="mt-3 grid gap-4">
        {list.map((r) => {
          const recs = s.recipients.filter((x) => x.requestId === r.id);
          const yes = recs.filter((x) => x.response === 'yes').length;
          const done = recs.filter((x) => x.donatedOn).length;
          return (
            <li key={r.id} className="rounded-[12px] bg-paper p-3">
              <p className="flex flex-wrap items-center gap-2">
                <GroupChip group={r.groupNeeded} strong />
                <span className="font-semibold">{r.units} unit{r.units === 1 ? '' : 's'}, {URGENCY[r.urgency]}, {r.place}</span>
                <span className="rounded-full bg-paper-deep px-3 text-sm font-semibold">{r.status === 'open' ? 'Open' : r.status === 'fulfilled' ? 'Fulfilled' : 'Cancelled'}</span>
              </p>
              <p className="mt-1 text-sm">Sent to {recs.length}. Said yes: {yes}. Donated: {done}.</p>
              <ul className="mt-2 grid gap-1">
                {recs.map((x) => {
                  const d = s.donors.find((y) => y.id === x.donorId)!;
                  return (
                    <li key={x.donorId} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="min-w-40">{d.name}</span>
                      <span>{x.donatedOn ? `Donated ${formatDate(x.donatedOn)}` : x.response ? `Answered: ${x.response}` : 'No answer yet'}</span>
                      {r.status === 'open' && x.response === 'yes' && !x.donatedOn && (
                        <button type="button" className="btn btn-quiet !min-h-9 !px-3" onClick={() => update((v) => markDonated(v, r.id, x.donorId))}>Mark donated</button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {r.status === 'open' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" onClick={() => update((v) => closeRequest(v, r.id, 'fulfilled'))}>Close as fulfilled</button>
                  <button type="button" className="btn btn-quiet" onClick={() => update((v) => closeRequest(v, r.id, 'cancelled'))}>Cancel request</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Everyone({ s }: { s: DemoState }) {
  const day = today(s);
  return (
    <section aria-labelledby="all-h" className={panel}>
      <h2 id="all-h" className="h3">All {s.donors.length} fictional donors</h2>
      <ul className="mt-3 grid gap-1 sm:grid-cols-2">
        {s.donors.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="min-w-36">{d.name}</span>
            {d.bloodGroup ? <GroupChip group={d.bloodGroup} /> : <span>Group unknown</span>}
            <span>{d.state !== 'active' ? (d.state === 'imported_unconfirmed' ? 'Imported, not confirmed' : 'Blocked') : !d.consentContact ? 'No consent to contact' : statusText(status(d, day))}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CoordinatorView({ s, update }: { s: DemoState; update: Update }) {
  return (
    <div className="grid gap-6">
      <Ready s={s} />
      <NewRequest s={s} update={update} />
      <Requests s={s} update={update} />
      <Everyone s={s} />
    </div>
  );
}
