import { useState } from 'react';
import { BLOOD_GROUPS, type BloodGroup, type Sex } from '../domain';
import { registerDonor, today, validateRegistration, type DemoState, type RegistrationInput } from './engine';
import { AREAS } from './seed';
import { panel } from './parts';

const EMPTY: RegistrationInput = {
  name: '', bloodGroup: null, sex: 'unspecified', area: AREAS[0], lastDonationOn: '',
  consentStore: false, consentContact: false, consentNotify: false,
};

export function RegisterView({ s, onDone }: { s: DemoState; onDone: (f: (s: DemoState) => DemoState, donorId: string) => void }) {
  const [form, setForm] = useState<RegistrationInput>(EMPTY);
  const [tried, setTried] = useState(false);
  const day = today(s);
  const problem = validateRegistration(form, day);
  const set = <K extends keyof RegistrationInput>(k: K, v: RegistrationInput[K]) => setForm({ ...form, [k]: v });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (problem) return;
    const { state, donorId } = registerDonor(s, form);
    onDone(() => state, donorId);
  }

  return (
    <section aria-labelledby="reg-h" className={`${panel} max-w-2xl`}>
      <h2 id="reg-h" className="h3">Register as a donor</h2>
      <p className="mt-1 text-sm text-charcoal-soft">Practice only. Use a made-up name. Nothing leaves this page.</p>
      <form className="mt-4 grid gap-4" onSubmit={submit} noValidate>
        <label>Name
          <input type="text" className="mt-1 w-full" maxLength={40} value={form.name} onChange={(e) => set('name', e.target.value)} autoComplete="off" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>Blood group
            <select className="mt-1 w-full" value={form.bloodGroup ?? ''} onChange={(e) => set('bloodGroup', (e.target.value || null) as BloodGroup | null)}>
              <option value="">I don’t know yet</option>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
          <label>Sex (only used to pick your waiting time)
            <select className="mt-1 w-full" value={form.sex} onChange={(e) => set('sex', e.target.value as Sex)}>
              <option value="male">Man</option>
              <option value="female">Woman</option>
              <option value="unspecified">Prefer not to say</option>
            </select>
          </label>
          <label>Area
            <select className="mt-1 w-full" value={form.area} onChange={(e) => set('area', e.target.value)}>
              {AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          <label>Last donation (leave empty if never)
            <input type="date" className="mt-1 w-full" max={day} value={form.lastDonationOn} onChange={(e) => set('lastDonationOn', e.target.value)} />
          </label>
        </div>
        <fieldset className="grid gap-3">
          <legend className="font-semibold">Your choices</legend>
          <label className="flex items-start gap-3"><input type="checkbox" checked={form.consentStore} onChange={(e) => set('consentStore', e.target.checked)} />
            <span>Keep my details so I can be on the donor list. (Required.)</span></label>
          <label className="flex items-start gap-3"><input type="checkbox" checked={form.consentContact} onChange={(e) => set('consentContact', e.target.checked)} />
            <span>Let coordinators ask me to donate. Without this I stay on the list but am never asked.</span></label>
          <label className="flex items-start gap-3"><input type="checkbox" checked={form.consentNotify} onChange={(e) => set('consentNotify', e.target.checked)} />
            <span>Send me notifications on this phone.</span></label>
        </fieldset>
        {tried && problem && <p role="alert" className="font-semibold">{problem}</p>}
        <div><button type="submit" className="btn btn-primary">Register</button></div>
      </form>
    </section>
  );
}
