import { useState, type FormEvent } from 'react';
import { BLOOD_GROUPS, type DonorStatus } from '../domain';
import { StatusChip } from '../demo/parts';
import { GroupChip, formatDate } from '../web/ui';
import { ApiError, api } from './api';
import { Busy, Field, Shell, panel, useApi } from './Shell';
import { Phone } from './Phone';
import { SignIn } from './SignIn';

interface Me {
  user: { name: string; email: string };
  isAdmin: boolean;
  donor: null | {
    name: string; phone: string; bloodGroup: string | null; sex: string; area: string | null; department: string | null; year: number | null;
    lastDonationOn: string | null; verifiedLastOn: string | null; status: DonorStatus; state: string;
    consents: { contact: boolean; notify: boolean }; unavailableUntil: string | null;
  };
  config: { areas: string[]; minWeightKg: number; adminContact: string; vapidPublicKey: string | null };
}

interface InboxItem {
  id: number; kind: 'request' | 'closed' | 'thanks' | 'eligible'; created_at: string; read_at: string | null; request_id: number | null;
  group_needed: string | null; units: number | null; urgency: string | null; place: string | null; contact_name: string | null; contact_phone: string | null;
  note: string | null; request_status: string | null; response: 'yes' | 'no' | 'later' | null; donated_at: string | null;
}

// The same wording as the lock screen (see public/sw.js). The inbox below is the source of truth if a push is missed.
const HEADLINE: Record<InboxItem['kind'], string> = {
  request: 'Blood request: tap to view', closed: 'Request closed', thanks: 'Thank you for donating', eligible: 'You can donate again',
};
const ANSWER = { yes: 'Yes, I can come', later: 'Ask me later', no: 'Can’t this time' } as const;

export function DonorApp() {
  const me = useApi<Me>('/api/me');
  if (me.error?.status === 401) return <Shell title="Sign in"><SignIn onDone={me.refresh} /></Shell>;
  if (me.error) return <Shell title="DonorLink app"><Busy error={me.error} /></Shell>;
  if (!me.data) return <Shell title="DonorLink app"><p>Loading…</p></Shell>;
  const m = me.data;
  return (
    <Shell title={m.donor ? 'My donor page' : 'Register'}>
      <p className="mb-4 flex flex-wrap items-center gap-3">
        <span>Signed in as <strong>{m.user.name}</strong></span>
        {m.isAdmin && <a className="btn btn-quiet" href="/admin">Coordinator page</a>}
        <button type="button" className="btn btn-quiet" onClick={async () => { await api('POST', '/api/auth/logout', {}); me.refresh(); }}>Sign out</button>
      </p>
      {m.donor ? <Dashboard me={m} refresh={me.refresh} /> : <Register me={m} onDone={me.refresh} />}
    </Shell>
  );
}

function Register({ me, onDone }: { me: Me; onDone: () => void }) {
  const [f, setF] = useState({ name: me.user.name, phone: '', bloodGroup: '', sex: 'unspecified', area: me.config.areas[0] ?? '', department: '', year: '', lastDonationOn: '', over18: false, weight: false, doctorDecides: false, store: false, contact: false, notify: false });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF({ ...f, [k]: v });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      await api('POST', '/api/donor', {
        name: f.name, phone: f.phone, bloodGroup: f.bloodGroup || null, sex: f.sex, area: f.area, department: f.department, year: f.year ? Number(f.year) : null,
        lastDonationOn: f.lastDonationOn, declarations: { over18: f.over18, weight: f.weight, doctorDecides: f.doctorDecides },
        consents: { store: f.store, contact: f.contact, notify: f.notify },
      });
      onDone();
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not register.'); }
    setSaving(false);
  }

  const check = (k: 'over18' | 'weight' | 'doctorDecides' | 'store' | 'contact' | 'notify', text: string) => (
    <label className="flex items-start gap-3"><input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} /><span>{text}</span></label>
  );
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,40rem)_minmax(0,1fr)]">
    <section aria-labelledby="reg" className={panel}>
      <h1 id="reg" className="h3">Register as a donor</h1>
      <form className="mt-4 grid gap-4" onSubmit={submit} noValidate>
        <Field label="Name"><input type="text" className="mt-1 w-full" maxLength={60} value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Mobile number"><input type="text" inputMode="tel" autoComplete="tel" className="mt-1 w-full" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Blood group">
            <select className="mt-1 w-full" value={f.bloodGroup} onChange={(e) => set('bloodGroup', e.target.value)}>
              <option value="">I don’t know yet</option>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </Field>
          <Field label="Sex (only used to pick your waiting time)">
            <select className="mt-1 w-full" value={f.sex} onChange={(e) => set('sex', e.target.value)}>
              <option value="male">Man</option><option value="female">Woman</option><option value="unspecified">Prefer not to say</option>
            </select>
          </Field>
          <Field label="Area"><select className="mt-1 w-full" value={f.area} onChange={(e) => set('area', e.target.value)}>{me.config.areas.map((a) => <option key={a} value={a}>{a}</option>)}</select></Field>
          <Field label="Department"><input type="text" className="mt-1 w-full" maxLength={60} value={f.department} onChange={(e) => set('department', e.target.value)} /></Field>
          <Field label="Year (1 to 6)"><input type="number" min={1} max={6} className="mt-1 w-full" value={f.year} onChange={(e) => set('year', e.target.value)} /></Field>
          <Field label="Last donation (leave empty if never)"><input type="date" className="mt-1 w-full" value={f.lastDonationOn} onChange={(e) => set('lastDonationOn', e.target.value)} /></Field>
        </div>
        {!f.bloodGroup && <p className="text-sm text-charcoal-soft">If you don’t know your group, you will not be asked for requests until you add it. A blood donation camp can test it for you.</p>}
        <fieldset className="grid gap-3">
          <legend className="font-semibold">Please confirm</legend>
          {check('over18', 'I am 18 or older.')}
          {check('weight', `I weigh at least ${me.config.minWeightKg} kg.`)}
          {check('doctorDecides', 'I understand the blood bank’s doctor decides whether I can donate.')}
        </fieldset>
        <fieldset className="grid gap-3">
          <legend className="font-semibold">Your choices</legend>
          {check('store', 'Keep my details so I can be on the donor list. (Required.)')}
          {check('contact', 'Let coordinators contact me for blood requests. (Required to register.)')}
          {check('notify', 'Send me notifications.')}
        </fieldset>
        {error && <p role="alert" className="font-semibold">{error}</p>}
        <div><button type="submit" className="btn btn-primary" disabled={saving}>Register</button></div>
      </form>
    </section>
    <aside aria-labelledby="after" className="measure">
      <h2 id="after" className="h3">What happens after you register</h2>
      <ul className="mt-3 grid list-disc gap-2 pl-5">
        <li>Only coordinators can see your name, phone number and blood group. Other students cannot.</li>
        <li>You are asked only when your blood group is needed and you are able to donate. Normally at most once every 3 days.</li>
        <li>After you donate you are not asked again until your waiting time is over.</li>
        <li>You can pause requests, turn off notifications, or delete everything we hold about you at any time.</li>
        <li>The blood bank’s doctor, not this site, decides whether you can donate.</li>
      </ul>
    </aside>
    </div>
  );
}

function Dashboard({ me, refresh }: { me: Me; refresh: () => void }) {
  const d = me.donor!;
  const inbox = useApi<{ items: InboxItem[] }>('/api/inbox');
  const [error, setError] = useState('');
  const act = async (fn: () => Promise<unknown>) => {
    setError('');
    try { await fn(); refresh(); inbox.refresh(); } catch (e) { setError(e instanceof ApiError ? e.message : 'That did not work.'); }
  };
  const away = d.unavailableUntil && d.unavailableUntil > new Date(Date.now() + 19_800_000).toISOString().slice(0, 10);

  if (inbox.error?.busy) return <Busy error={inbox.error} />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section aria-labelledby="mine" className={panel}>
        <h1 id="mine" className="h3">{d.name}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-2">
          {d.bloodGroup ? <GroupChip group={d.bloodGroup as never} /> : <span>Blood group not known yet</span>}
          <span>{d.area}</span>
          <StatusChip status={d.status} />
        </p>
        {d.status.kind === 'cooling_down' && <p className="mt-3 measure">You are in your waiting time. Coordinators will not ask you until {formatDate(d.status.eligibleFrom)}.</p>}
        {d.state === 'blocked' && <p className="mt-3 measure">This record is blocked. Contact a coordinator{me.config.adminContact ? ` on ${me.config.adminContact}` : ''}.</p>}
        {!d.bloodGroup && <p className="mt-3 measure">You will not be asked for requests until you add your blood group.</p>}
        <p className="mt-3 text-sm">Last donation: {d.verifiedLastOn ? `${formatDate(d.verifiedLastOn)} (confirmed by a coordinator)` : d.lastDonationOn ? `${formatDate(d.lastDonationOn)} (you told us; not confirmed yet)` : 'none recorded'}.</p>

        <h2 className="h3 mt-6">Your choices</h2>
        <div className="mt-2 grid gap-2">
          <label className="flex items-start gap-3"><input type="checkbox" checked={d.consents.contact} onChange={(e) => act(() => api('POST', '/api/donor/consents', { contact: e.target.checked }))} /><span>Coordinators may contact me for blood requests</span></label>
          <label className="flex items-start gap-3"><input type="checkbox" checked={d.consents.notify} onChange={(e) => act(() => api('POST', '/api/donor/consents', { notify: e.target.checked }))} /><span>Send me notifications</span></label>
        </div>
        <Phone publicKey={me.config.vapidPublicKey} consent={d.consents.notify} />
        <div className="mt-4 flex flex-wrap gap-2">
          {away
            ? <button type="button" className="btn btn-quiet" onClick={() => act(() => api('POST', '/api/donor/unavailable', { days: null }))}>I’m available again</button>
            : <button type="button" className="btn btn-quiet" onClick={() => act(() => api('POST', '/api/donor/unavailable', { days: 14 }))}>I’m unavailable for 14 days</button>}
          <button type="button" className="btn btn-quiet" onClick={() => { if (confirm('Delete everything we hold about you? This cannot be undone.')) act(() => api('DELETE', '/api/donor')); }}>Delete my data</button>
        </div>
        {error && <p role="alert" className="mt-3 font-semibold">{error}</p>}
      </section>

      <section aria-labelledby="inbox" className={panel}>
        <div className="flex items-center justify-between gap-2"><h2 id="inbox" className="h3">Requests for me</h2><button type="button" className="btn btn-quiet" onClick={inbox.refresh}>Refresh</button></div>
        {inbox.data?.items.length === 0 && <p className="mt-3">Nothing yet. If someone needs your group and you are eligible, it will show up here.</p>}
        <ul className="mt-3 grid gap-4">
          {inbox.data?.items.map((n) => (
            <li key={n.id} className="rounded-[12px] border-2 border-charcoal bg-paper p-3">
              <p className="font-semibold">{HEADLINE[n.kind]}</p>
              {n.group_needed && (n.kind === 'request' || n.kind === 'closed') && (
                <div className="mt-2">
                  <p className="flex flex-wrap items-center gap-2"><span>Needs</span><GroupChip group={n.group_needed as never} strong /><span>{n.units} unit{n.units === 1 ? '' : 's'}, {n.urgency}, {n.place}</span></p>
                  <p className="mt-1 text-sm">Contact: {n.contact_name}{n.note ? `. ${n.note}` : ''}</p>
                  {n.contact_phone && <p className="mt-2"><a className="btn btn-quiet" href={`tel:${n.contact_phone}`}>Call {n.contact_name}</a></p>}
                  {n.request_status !== 'open' ? <p className="mt-2 font-semibold">This request is {n.request_status}. Thank you for being ready.</p>
                    : n.donated_at ? <p className="mt-2 font-semibold">Your donation is recorded. Thank you.</p>
                      : (
                        <fieldset className="mt-2">
                          <legend className="text-sm font-semibold">Can you come?{n.response ? ` You said: ${ANSWER[n.response]}.` : ''}</legend>
                          <div className="mt-1 flex flex-wrap gap-2">
                            {(['yes', 'later', 'no'] as const).map((r) => (
                              <button key={r} type="button" aria-pressed={n.response === r} className={`btn ${n.response === r ? 'btn-primary' : 'btn-quiet'}`} onClick={() => act(() => api('POST', `/api/requests/${n.request_id}/respond`, { response: r }))}>{ANSWER[r]}</button>
                            ))}
                          </div>
                        </fieldset>
                      )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
