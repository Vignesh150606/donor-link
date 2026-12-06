import { useEffect, useState, type FormEvent } from 'react';
import { BLOOD_GROUPS, type BloodGroup, type DonorStatus } from '../domain';
import { StatusChip } from '../demo/parts';
import { GroupChip, formatDate } from '../web/ui';
import { ApiError, api } from './api';
import { Busy, Field, Shell, panel, useApi } from './Shell';
import { SignIn } from './SignIn';

type Tab = 'home' | 'donors' | 'request' | 'requests' | 'import' | 'settings' | 'audit';
const TABS: [Tab, string][] = [['home', 'Dashboard'], ['donors', 'Donors'], ['request', 'New request'], ['requests', 'Requests'], ['import', 'Import and export'], ['settings', 'Settings'], ['audit', 'Activity']];

interface Card {
  id: number; name: string; phone: string; bloodGroup: BloodGroup | null; area: string | null; department: string | null; year: number | null;
  state: string; status: DonorStatus; consentContact: boolean; pushReachable: boolean; lastDonationOn: string | null; verifiedLastOn: string | null;
}

const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;
const msg = (e: unknown) => (e instanceof ApiError ? e.message : 'That did not work.');
const today = () => new Date(Date.now() + 19_800_000).toISOString().slice(0, 10);

export function AdminApp() {
  const me = useApi<{ user: { name: string }; isAdmin: boolean }>('/api/me');
  const [tab, setTab] = useState<Tab>('home');
  if (me.error?.status === 401) return <Shell title="Sign in"><SignIn onDone={me.refresh} /></Shell>;
  if (me.error) return <Shell title="Coordinator"><Busy error={me.error} /></Shell>;
  if (!me.data) return <Shell title="Coordinator"><p>Loading…</p></Shell>;
  if (!me.data.isAdmin) return <Shell title="Coordinator"><section className={panel}><h1 className="h3">Coordinators only</h1><p className="mt-2">This page is for coordinators. <a href="/app">Go to your donor page</a>.</p></section></Shell>;
  return (
    <Shell title="Coordinator" nav={
      <nav aria-label="Coordinator sections" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-5">
        {TABS.map(([k, l]) => <button key={k} type="button" aria-current={tab === k ? 'page' : undefined} className={`btn whitespace-nowrap ${tab === k ? 'btn-primary' : 'btn-quiet'}`} onClick={() => setTab(k)}>{l}</button>)}
      </nav>}>
      {tab === 'home' && <Dashboard />}
      {tab === 'donors' && <Donors />}
      {tab === 'request' && <NewRequest onSent={() => setTab('requests')} />}
      {tab === 'requests' && <Requests />}
      {tab === 'import' && <ImportExport />}
      {tab === 'settings' && <SettingsTab />}
      {tab === 'audit' && <Activity />}
    </Shell>
  );
}

// ------------------------------------------------------------------ dashboard

function Dashboard() {
  const s = useApi<{ total: number; eligible: number; cooling: number; unavailable: number; unconfirmed: number; noGroup: number; readyByGroup: Record<string, number>; lowStock: string[]; threshold: number; openRequests: number; recentDonations: { donated_on: string; kind: string }[] }>('/api/admin/stats');
  const month = useApi<{ month: string; donations: number; requests: number; sent: number; answered: number; yes: number; responseRate: number | null }>('/api/admin/report');
  const health = useApi<{ rows: Record<string, number>; adminActionsToday: number; freePlanNote: string }>('/api/admin/health');
  if (s.error) return <Busy error={s.error} />;
  if (!s.data) return <p>Loading…</p>;
  const d = s.data;
  return (
    <div className="grid gap-6">
      <section className={panel} aria-labelledby="d-h">
        <div className="flex items-center justify-between gap-2"><h1 id="d-h" className="h3">Today</h1><button type="button" className="btn btn-quiet" onClick={() => { s.refresh(); month.refresh(); health.refresh(); }}>Refresh</button></div>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([['Donors', d.total], ['Ready to be asked', d.eligible], ['Cooling down', d.cooling], ['Open requests', d.openRequests]] as const).map(([l, n]) => (
            <li key={l} className="rounded-[12px] bg-paper p-3"><p className="text-sm">{l}</p><p className="text-2xl font-semibold tabular-nums">{n}</p></li>
          ))}
        </ul>
        <p className="mt-3 text-sm">Unavailable: {d.unavailable}. Imported, awaiting confirmation: {d.unconfirmed}. Blood group not known: {d.noGroup}.</p>
      </section>
      <section className={panel} aria-labelledby="g-h">
        <h2 id="g-h" className="h3">Ready by group</h2>
        <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {BLOOD_GROUPS.map((g) => (
            <li key={g} className="rounded-[12px] bg-paper p-2 text-center"><GroupChip group={g} /><p className="mt-1 text-xl font-semibold tabular-nums">{d.readyByGroup[g]}</p>{d.lowStock.includes(g) && <p className="text-xs font-semibold">Low</p>}</li>
          ))}
        </ul>
        <p className="mt-2 text-sm">“Low” means fewer than {d.threshold} donors ready.</p>
      </section>
      <section className={panel} aria-labelledby="m-h">
        <h2 id="m-h" className="h3">This month</h2>
        {month.data && <p className="mt-2">{month.data.donations} donations, {month.data.requests} requests, {month.data.sent} donors asked, {month.data.yes} said yes{month.data.responseRate === null ? '' : `, ${month.data.responseRate}% answered`}.</p>}
        {d.recentDonations.length > 0 && <p className="mt-2 text-sm">Latest donations: {d.recentDonations.map((x) => `${formatDate(x.donated_on)} (${x.kind})`).join(', ')}.</p>}
      </section>
      <section className={panel} aria-labelledby="h-h">
        <h2 id="h-h" className="h3">Health</h2>
        {health.data && <>
          <p className="mt-2 text-sm">Rows: {Object.entries(health.data.rows).map(([k, v]) => `${k} ${v}`).join(', ')}. Coordinator actions today: {health.data.adminActionsToday}.</p>
          <p className="mt-1 text-sm text-charcoal-soft">{health.data.freePlanNote}</p>
        </>}
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ donors and camp mode

function Donors() {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<Card[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today());
  const [kind, setKind] = useState('camp');
  const [loading, setLoading] = useState(false);

  async function load(from: number | null, replace: boolean) {
    setLoading(true);
    try {
      const p = new URLSearchParams({ q, group, status });
      if (from) p.set('cursor', String(from));
      const r = await api<{ donors: Card[]; nextCursor: number | null }>('GET', `/api/admin/donors?${p}`);
      setRows((old) => (replace ? r.donors : [...old, ...r.donors]));
      setCursor(r.nextCursor);
    } catch (e) { setNote(msg(e)); }
    setLoading(false);
  }
  useEffect(() => { void load(null, true); }, []);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setNote(ok); await load(null, true); } catch (e) { setNote(msg(e)); }
  };

  return (
    <section className={panel} aria-labelledby="dn">
      <h1 id="dn" className="h3">Donors</h1>
      <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={(e: FormEvent) => { e.preventDefault(); void load(null, true); }}>
        <Field label="Search name or phone"><input type="text" className="mt-1" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label="Group"><select className="mt-1 block" value={group} onChange={(e) => setGroup(e.target.value)}><option value="">All</option>{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</select></Field>
        <Field label="Status"><select className="mt-1 block" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option><option value="eligible">Ready</option><option value="cooling_down">Cooling down</option><option value="unavailable">Unavailable</option><option value="imported">Imported, unconfirmed</option><option value="push">Can receive push</option></select></Field>
        <button type="submit" className="btn btn-primary">Search</button>
      </form>

      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-[12px] bg-paper p-3">
        <p className="min-h-11 content-center font-semibold">{picked.size} selected</p>
        <Field label="Donation date"><input type="date" className="mt-1" max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Type"><select className="mt-1 block" value={kind} onChange={(e) => setKind(e.target.value)}><option value="camp">Camp</option><option value="hospital">Hospital</option><option value="emergency">Emergency</option></select></Field>
        <button type="button" className="btn btn-primary" disabled={picked.size === 0 || picked.size > 80}
          onClick={() => act(async () => { await api('POST', '/api/admin/donations', { donorIds: [...picked], donatedOn: date, kind }); setPicked(new Set()); }, 'Donations recorded. These donors are now in their waiting time.')}>Record donation for selected</button>
      </div>
      <p role="status" className="mt-2 font-semibold">{note}</p>

      <ul className="mt-3 grid gap-2">
        {rows.map((d) => (
          <li key={d.id} className="rounded-[12px] bg-paper p-3">
            <div className="flex flex-wrap items-center gap-2">
              <input type="checkbox" aria-label={`Select ${d.name}`} checked={picked.has(d.id)} onChange={() => setPicked((p) => { const n = new Set(p); if (n.has(d.id)) n.delete(d.id); else n.add(d.id); return n; })} />
              <span className="font-semibold">{d.name}</span>
              {d.bloodGroup ? <GroupChip group={d.bloodGroup} /> : <span>Group unknown</span>}
              <span className="text-sm">{d.area ?? 'No area'}{d.department ? `, ${d.department}` : ''}{d.year ? ` year ${d.year}` : ''}</span>
              {d.state === 'imported_unconfirmed' ? <span className="text-sm font-semibold">Imported, not confirmed</span> : d.state === 'blocked' ? <span className="text-sm font-semibold">Blocked</span> : <StatusChip status={d.status} />}
              {!d.consentContact && d.state === 'active' && <span className="text-sm font-semibold">Not to be contacted</span>}
              <span className="text-sm">{d.pushReachable ? 'Push on' : 'No push'}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <a className="btn btn-quiet !min-h-9" href={`tel:${d.phone}`}>Call {d.phone}</a>
              <a className="btn btn-quiet !min-h-9" href={waLink(d.phone)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              {d.lastDonationOn && d.verifiedLastOn !== d.lastDonationOn && <button type="button" className="btn btn-quiet !min-h-9" onClick={() => act(() => api('POST', `/api/admin/donors/${d.id}/verify`, {}), 'Date confirmed.')}>Confirm {formatDate(d.lastDonationOn)}</button>}
              <button type="button" className="btn btn-quiet !min-h-9" onClick={() => act(() => api('POST', `/api/admin/donors/${d.id}/unavailable`, { days: 14 }), 'Marked unavailable for 14 days.')}>Unavailable 14 days</button>
              <button type="button" className="btn btn-quiet !min-h-9" onClick={() => act(() => api('POST', `/api/admin/donors/${d.id}/block`, { blocked: d.state !== 'blocked' }), d.state === 'blocked' ? 'Unblocked.' : 'Blocked.')}>{d.state === 'blocked' ? 'Unblock' : 'Block'}</button>
              <button type="button" className="btn btn-quiet !min-h-9" onClick={() => { if (confirm(`Delete ${d.name} and everything about them? This cannot be undone.`)) void act(() => api('DELETE', `/api/admin/donors/${d.id}`), 'Deleted.'); }}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {rows.length === 0 && !loading && <p className="mt-3">No donors match.</p>}
      {cursor && <button type="button" className="btn btn-quiet mt-3" onClick={() => load(cursor, false)}>Show more</button>}
    </section>
  );
}

// ------------------------------------------------------------------ new request

interface Ranked extends Card { rank: number; reasons: string[] }
interface Preview { ranked: Ranked[]; notAvailable: (Card & { status: DonorStatus })[]; leftOutByContactCap: number; quietHours: boolean; sendChunk: number }

function NewRequest({ onSent }: { onSent: () => void }) {
  const [f, setF] = useState({ groupNeeded: 'B+', units: 2, urgency: 'routine', place: '', neededBy: '', contactName: '', contactPhone: '', note: '' });
  const [confirmed, setConfirmed] = useState(false);
  const [pre, setPre] = useState<Preview | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [note, setNote] = useState('');
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF({ ...f, [k]: v }); setPre(null); };
  const areas = useApi<{ settings: { areas: string[] } }>('/api/admin/settings');

  async function preview(e: FormEvent) {
    e.preventDefault();
    setNote('');
    try {
      const r = await api<Preview>('POST', '/api/admin/requests/preview', { ...f, criticalConfirmed: confirmed });
      setPre(r);
      setPicked(new Set(r.ranked.slice(0, Math.min(r.sendChunk, f.units * 3)).map((d) => d.id)));
    } catch (err) { setNote(msg(err)); }
  }
  async function send() {
    try {
      const r = await api<{ requestId: number; sent: number[]; skipped: number[] }>('POST', '/api/admin/requests', { ...f, donorIds: [...picked], criticalConfirmed: confirmed });
      setNote(`Sent to ${r.sent.length} donor${r.sent.length === 1 ? '' : 's'}${r.skipped.length ? `. ${r.skipped.length} could not be asked and were skipped` : ''}.`);
      onSent();
    } catch (err) { setNote(msg(err)); }
  }

  return (
    <section className={panel} aria-labelledby="nr">
      <h1 id="nr" className="h3">New request</h1>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={preview}>
        <Field label="Blood group needed"><select className="mt-1 w-full" value={f.groupNeeded} onChange={(e) => set('groupNeeded', e.target.value)}>{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</select></Field>
        <Field label="Units (whole blood)"><input type="number" min={1} max={10} className="mt-1 w-full" value={f.units} onChange={(e) => set('units', Number(e.target.value))} /></Field>
        <Field label="Urgency"><select className="mt-1 w-full" value={f.urgency} onChange={(e) => { set('urgency', e.target.value); setConfirmed(false); }}><option value="routine">Routine</option><option value="urgent">Urgent</option><option value="critical">Critical</option></select></Field>
        <Field label="Place"><input type="text" list="areas" maxLength={60} className="mt-1 w-full" value={f.place} onChange={(e) => set('place', e.target.value)} /><datalist id="areas">{areas.data?.settings.areas.map((a) => <option key={a} value={a} />)}</datalist></Field>
        <Field label="Needed by (optional)"><input type="date" className="mt-1 w-full" value={f.neededBy} onChange={(e) => set('neededBy', e.target.value)} /></Field>
        <Field label="Contact person"><input type="text" maxLength={60} className="mt-1 w-full" value={f.contactName} onChange={(e) => set('contactName', e.target.value)} /></Field>
        <Field label="Contact mobile"><input type="text" inputMode="tel" className="mt-1 w-full" value={f.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} /></Field>
        <Field label={`Short note (${140 - f.note.length} left). Do not write any patient identity.`}><input type="text" maxLength={140} className="mt-1 w-full" value={f.note} onChange={(e) => set('note', e.target.value)} /></Field>
        {f.urgency === 'critical' && <label className="flex items-start gap-2 sm:col-span-2"><input type="checkbox" checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); setPre(null); }} /><span>I confirm this is critical. Allow asking donors who were asked in the last 72 hours, and sending in quiet hours. Donors in their waiting time are never asked.</span></label>}
        <div className="sm:col-span-2"><button type="submit" className="btn btn-primary">Find donors</button></div>
      </form>
      <p role="status" className="mt-2 font-semibold">{note}</p>

      {pre && <>
        {pre.quietHours && <p className="mt-3 font-semibold">It is quiet hours. Routine and urgent requests cannot be sent until the morning.</p>}
        <h2 className="h3" style={{ marginTop: '1.5rem' }}>Who can be asked ({pre.ranked.length})</h2>
        <p className="mt-1 text-sm text-charcoal-soft">Best match first. You can send to at most {pre.sendChunk} donors at a time; send the next group from the request page.</p>
        <ol className="mt-2 grid gap-2">
          {pre.ranked.map((d) => (
            <li key={d.id} className="rounded-[12px] bg-paper p-3">
              <label className="flex items-start gap-3">
                <input type="checkbox" className="mt-1.5" aria-label={`Select ${d.name}`} checked={picked.has(d.id)} onChange={() => setPicked((p) => { const n = new Set(p); if (n.has(d.id)) n.delete(d.id); else n.add(d.id); return n; })} />
                <span>
                  <span className="flex flex-wrap items-center gap-2"><span className="font-semibold tabular-nums">{d.rank}.</span><span className="font-semibold">{d.name}</span>{d.bloodGroup && <GroupChip group={d.bloodGroup} />}<span className="text-sm">{d.pushReachable ? 'Push' : 'No push: call or WhatsApp'}</span></span>
                  <span className="block text-sm text-charcoal-soft">{d.reasons.join('. ')}.</span>
                </span>
              </label>
            </li>
          ))}
        </ol>
        {pre.leftOutByContactCap > 0 && <p className="mt-2 text-sm">{pre.leftOutByContactCap} compatible donor(s) were asked in the last 72 hours and are left out.</p>}
        {pre.notAvailable.length > 0 && <>
          <h2 className="h3" style={{ marginTop: '1.5rem' }}>Not available ({pre.notAvailable.length})</h2>
          <p className="mt-1 text-sm text-charcoal-soft">Compatible, but in their waiting time or away. They cannot be selected.</p>
          <ul className="mt-2 grid gap-2">{pre.notAvailable.map((d) => <li key={d.id} className="flex flex-wrap items-center gap-2 rounded-[12px] border border-charcoal/20 p-3 text-charcoal-soft"><span>{d.name}</span>{d.bloodGroup && <GroupChip group={d.bloodGroup} />}<StatusChip status={d.status} /></li>)}</ul>
        </>}
        <div className="mt-4"><button type="button" className="btn btn-primary" disabled={picked.size === 0 || picked.size > pre.sendChunk} onClick={send}>Send to {picked.size} donor{picked.size === 1 ? '' : 's'}</button></div>
      </>}
    </section>
  );
}

// ------------------------------------------------------------------ requests

interface Req { id: number; group_needed: BloodGroup; units: number; urgency: string; place: string; status: string; created_at: string; sent: number; yes: number; donated: number }
interface Rec { donor_id: number; name: string; phone: string; blood_group: BloodGroup | null; response: string | null; donated_at: string | null }

function Requests() {
  const list = useApi<{ requests: Req[] }>('/api/admin/requests');
  const [open, setOpen] = useState<number | null>(null);
  if (list.error) return <Busy error={list.error} />;
  return (
    <section className={panel} aria-labelledby="rq">
      <div className="flex items-center justify-between gap-2"><h1 id="rq" className="h3">Requests</h1><button type="button" className="btn btn-quiet" onClick={list.refresh}>Refresh</button></div>
      {list.data?.requests.length === 0 && <p className="mt-3">No requests yet.</p>}
      <ul className="mt-3 grid gap-3">
        {list.data?.requests.map((r) => (
          <li key={r.id} className="rounded-[12px] bg-paper p-3">
            <button type="button" className="flex w-full flex-wrap items-center gap-2 text-left" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
              <GroupChip group={r.group_needed} strong /><span className="font-semibold">{r.units} unit{r.units === 1 ? '' : 's'}, {r.urgency}, {r.place}</span>
              <span className="rounded-full bg-paper-deep px-3 text-sm font-semibold">{r.status}</span>
              <span className="text-sm">Sent {r.sent}, yes {r.yes}, donated {r.donated}</span>
            </button>
            {open === r.id && <Detail id={r.id} onChange={list.refresh} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Detail({ id, onChange }: { id: number; onChange: () => void }) {
  const d = useApi<{ request: { status: string; group_needed: BloodGroup; urgency: string; place: string; contact_name: string; contact_phone: string }; recipients: Rec[] }>(`/api/admin/requests/${id}`);
  const [note, setNote] = useState('');
  const [more, setMore] = useState<Ranked[] | null>(null);
  if (!d.data) return <p className="mt-2">Loading…</p>;
  const { request, recipients } = d.data;
  const isOpen = request.status === 'open';
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setNote(ok); d.refresh(); onChange(); } catch (e) { setNote(msg(e)); } };

  async function findMore() {
    try {
      const r = await api<Preview>('POST', '/api/admin/requests/preview', { groupNeeded: request.group_needed, units: 1, urgency: request.urgency, place: request.place, criticalConfirmed: false });
      const already = new Set(recipients.map((x) => x.donor_id));
      setMore(r.ranked.filter((x) => !already.has(x.id)).slice(0, 10));
    } catch (e) { setNote(msg(e)); }
  }

  return (
    <div className="mt-3">
      <ul className="grid gap-1">
        {recipients.map((r) => (
          <li key={r.donor_id} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="min-w-40 font-semibold">{r.name}</span>
            <span>{r.donated_at ? 'Donated' : r.response ? `Answered: ${r.response}` : 'No answer yet'}</span>
            <a className="btn btn-quiet !min-h-9" href={`tel:${r.phone}`}>Call</a>
            <a className="btn btn-quiet !min-h-9" href={waLink(r.phone)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            {isOpen && !r.donated_at && <button type="button" className="btn btn-quiet !min-h-9" onClick={() => act(() => api('POST', '/api/admin/donations', { donorIds: [r.donor_id], donatedOn: today(), kind: 'emergency', requestId: id }), `${r.name} marked donated. Their waiting time has started.`)}>Mark donated</button>}
          </li>
        ))}
      </ul>
      {isOpen && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-quiet" onClick={findMore}>Notify the next donors</button>
          <button type="button" className="btn btn-primary" onClick={() => act(() => api('POST', `/api/admin/requests/${id}/close`, { status: 'fulfilled' }), 'Marked fulfilled.')}>Mark fulfilled</button>
          <button type="button" className="btn btn-quiet" onClick={() => act(() => api('POST', `/api/admin/requests/${id}/close`, { status: 'cancelled' }), 'Cancelled. Donors were told it is closed.')}>Cancel request</button>
        </div>
      )}
      {more && (
        <div className="mt-3">
          {more.length === 0 ? <p>Nobody else can be asked right now.</p> : <>
            <p className="font-semibold">Next in line</p>
            <ul className="mt-1 grid gap-1 text-sm">{more.map((m) => <li key={m.id}>{m.rank}. {m.name} {m.bloodGroup} ({m.reasons[0]})</li>)}</ul>
            <button type="button" className="btn btn-primary mt-2" onClick={() => act(() => api('POST', `/api/admin/requests/${id}/send`, { donorIds: more.map((m) => m.id), criticalConfirmed: false }), 'Sent to the next donors.')}>Send to these {more.length}</button>
          </>}
        </div>
      )}
      <p role="status" className="mt-2 font-semibold">{note}</p>
    </div>
  );
}

// ------------------------------------------------------------------ import and export

function ImportExport() {
  const [csv, setCsv] = useState('');
  const [attested, setAttested] = useState(false);
  const [result, setResult] = useState<{ rows: { line: number; errors: string[] }[]; valid: number; imported: number } | null>(null);
  const [note, setNote] = useState('');
  const run = async (commit: boolean) => {
    try { setResult(await api('POST', '/api/admin/import', { csv, commit, attested })); setNote(commit ? 'Imported. These donors are awaiting confirmation and will not be contacted until they sign in and agree.' : ''); } catch (e) { setNote(msg(e)); }
  };
  return (
    <section className={panel} aria-labelledby="im">
      <h1 id="im" className="h3">Import and export</h1>
      <p className="mt-2 measure">Import needs a header row with <code>name</code> and <code>phone</code>. Optional: <code>blood_group</code>, <code>sex</code>, <code>area</code>, <code>department</code>, <code>year</code>, <code>last_donation_date</code>. Up to 500 rows.</p>
      <label className="mt-3 block">Choose a CSV file
        <input type="file" accept=".csv,text/csv" className="mt-1 block" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setCsv(await f.text()); setResult(null); } }} />
      </label>
      <label className="mt-3 block">Or paste it here
        <textarea className="mt-1 w-full rounded-[12px] border-2 border-charcoal bg-paper p-2" rows={5} value={csv} onChange={(e) => { setCsv(e.target.value); setResult(null); }} />
      </label>
      <label className="mt-3 flex items-start gap-3"><input type="checkbox" checked={attested} onChange={(e) => setAttested(e.target.checked)} /><span>I confirm these donors gave consent at a camp or on a form to be kept on this list and contacted.</span></label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-quiet" disabled={!csv} onClick={() => run(false)}>Check the file</button>
        <button type="button" className="btn btn-primary" disabled={!csv || !attested} onClick={() => run(true)}>Import valid rows</button>
        <a className="btn btn-quiet" href="/api/admin/export.csv" download>Export donors (no phone numbers)</a>
      </div>
      <p role="status" className="mt-2 font-semibold">{note}</p>
      {result && <>
        <p className="mt-2">{result.valid} of {result.rows.length} rows are valid.{result.imported ? ` ${result.imported} imported.` : ''}</p>
        <ul className="mt-1 text-sm">{result.rows.filter((r) => r.errors.length).map((r) => <li key={r.line}>Line {r.line}: {r.errors.join('; ')}</li>)}</ul>
      </>}
    </section>
  );
}

// ------------------------------------------------------------------ settings and activity

function SettingsTab() {
  const s = useApi<{ settings: Record<string, unknown> & { intervals: Record<string, { months: number; days: number }>; areas: string[] } }>('/api/admin/settings');
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!s.data) return;
    const v = s.data.settings;
    setForm({
      liveMode: String(v.liveMode), minWeightKg: String(v.minWeightKg), lowStockThreshold: String(v.lowStockThreshold), contactCapHours: String(v.contactCapHours), sendChunk: String(v.sendChunk),
      quietStartHour: String(v.quietStartHour), quietEndHour: String(v.quietEndHour), adminContact: String(v.adminContact), areas: v.areas.join(', '),
      mMonths: String(v.intervals.male!.months), mDays: String(v.intervals.male!.days), fMonths: String(v.intervals.female!.months), fDays: String(v.intervals.female!.days), uMonths: String(v.intervals.unspecified!.months), uDays: String(v.intervals.unspecified!.days),
    });
  }, [s.data]);
  if (s.error) return <Busy error={s.error} />;
  if (!form) return <p>Loading…</p>;
  const n = (k: string) => Number(form[k]);
  const field = (k: string, label: string, type = 'text') => <Field label={label}><input type={type} className="mt-1 w-full" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>;

  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      await api('PUT', '/api/admin/settings', {
        liveMode: form!.liveMode === 'true', minWeightKg: n('minWeightKg'), lowStockThreshold: n('lowStockThreshold'), contactCapHours: n('contactCapHours'), sendChunk: n('sendChunk'),
        quietStartHour: n('quietStartHour'), quietEndHour: n('quietEndHour'), adminContact: form!.adminContact, areas: (form!.areas ?? '').split(',').map((a) => a.trim()).filter(Boolean),
        intervals: { male: { months: n('mMonths'), days: n('mDays') }, female: { months: n('fMonths'), days: n('fDays') }, unspecified: { months: n('uMonths'), days: n('uDays') } },
      });
      setNote('Saved.'); s.refresh();
    } catch (err) { setNote(msg(err)); }
  }
  return (
    <section className={panel} aria-labelledby="st">
      <h1 id="st" className="h3">Settings</h1>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={save}>
        <Field label="Live app"><select className="mt-1 w-full" value={form.liveMode} onChange={(e) => setForm({ ...form, liveMode: e.target.value })}><option value="true">On</option><option value="false">Off (people see the busy message)</option></select></Field>
        {field('adminContact', 'Coordinator contact number shown to donors')}
        {field('minWeightKg', 'Minimum weight (kg)', 'number')}
        {field('lowStockThreshold', 'Low-stock threshold (donors per group)', 'number')}
        {field('contactCapHours', 'Hours between requests to the same donor', 'number')}
        {field('sendChunk', 'Most donors per send (1 to 25)', 'number')}
        {field('quietStartHour', 'Quiet hours start (IST hour)', 'number')}
        {field('quietEndHour', 'Quiet hours end (IST hour)', 'number')}
        {field('mMonths', 'Men: months', 'number')}{field('mDays', 'Men: at least days', 'number')}
        {field('fMonths', 'Women: months', 'number')}{field('fDays', 'Women: at least days', 'number')}
        {field('uMonths', 'Prefer not to say: months', 'number')}{field('uDays', 'Prefer not to say: at least days', 'number')}
        <div className="sm:col-span-2">{field('areas', 'Areas (comma separated)')}</div>
        <div className="sm:col-span-2"><button type="submit" className="btn btn-primary">Save settings</button></div>
      </form>
      <p role="status" className="mt-2 font-semibold">{note}</p>
    </section>
  );
}

function Activity() {
  const a = useApi<{ entries: { id: number; at: string; action: string; target_type: string | null; target_id: string | null; detail: string | null }[] }>('/api/admin/audit');
  if (a.error) return <Busy error={a.error} />;
  return (
    <section className={panel} aria-labelledby="ac">
      <div className="flex items-center justify-between gap-2"><h1 id="ac" className="h3">Activity</h1><button type="button" className="btn btn-quiet" onClick={a.refresh}>Refresh</button></div>
      <p className="mt-1 text-sm text-charcoal-soft">What coordinators and the system did. No names or phone numbers are stored here.</p>
      <ul className="mt-3 grid gap-1 text-sm">
        {a.data?.entries.map((e) => <li key={e.id}><span className="tabular-nums">{e.at.replace('T', ' ').slice(0, 16)} UTC</span> {e.action.replace(/_/g, ' ')}{e.target_type ? ` (${e.target_type} ${e.target_id ?? ''})` : ''}{e.detail ? `: ${e.detail}` : ''}</li>)}
      </ul>
    </section>
  );
}
