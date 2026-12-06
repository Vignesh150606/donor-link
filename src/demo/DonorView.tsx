import { addDays, status } from '../domain';
import { GroupChip, formatDate } from '../web/ui';
import { PUSH_TEXT, respond, setUnavailable, today, type DemoRequest, type DemoState, type Response } from './engine';
import { StatusChip, panel } from './parts';

const LABEL: Record<Response, string> = { yes: 'Yes, I can come', later: 'Maybe later', no: 'No' };

export function DonorView({ s, donorId, update }: { s: DemoState; donorId: string; update: (f: (s: DemoState) => DemoState) => void }) {
  const me = s.donors.find((d) => d.id === donorId);
  if (!me) return null;
  const day = today(s);
  const st = status(me, day);
  const mine = s.inbox.filter((i) => i.donorId === donorId).slice().reverse();
  const reqOf = (id: number | null): DemoRequest | undefined => s.requests.find((r) => r.id === id);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section aria-labelledby="me-h" className={panel}>
        <h2 id="me-h" className="h3">{me.name}</h2>
        <p className="mt-2 flex flex-wrap items-center gap-2">
          {me.bloodGroup ? <GroupChip group={me.bloodGroup} /> : <span>Group not known yet</span>}
          <span>{me.area}</span>
          <StatusChip status={st} />
        </p>
        {st.kind === 'cooling_down' && (
          <p className="mt-3 measure">You are in your waiting time. Coordinators will not see you in a request list until {formatDate(st.eligibleFrom)}.</p>
        )}
        {me.state !== 'active' && <p className="mt-3 measure">This record is not active, so no request can be sent to it.</p>}
        {!me.consentContact && <p className="mt-3 measure">This donor did not agree to be contacted, so no request can be sent.</p>}
        <div className="mt-4">
          {me.unavailableUntil && me.unavailableUntil > day ? (
            <button type="button" className="btn btn-quiet" onClick={() => update((x) => setUnavailable(x, donorId, null))}>I’m available again</button>
          ) : (
            <button type="button" className="btn btn-quiet" onClick={() => update((x) => setUnavailable(x, donorId, addDays(today(x), 14)))}>I’m unavailable for 14 days</button>
          )}
        </div>
      </section>

      <section aria-labelledby="inbox-h" className={panel}>
        <h2 id="inbox-h" className="h3">Notifications</h2>
        <p className="mt-1 text-sm text-charcoal-soft">Each one shows the phone’s lock screen first, then what you see after you open the app. The lock screen never shows a blood group, place or name.</p>
        {mine.length === 0 && <p className="mt-4">Nothing yet. Switch to the coordinator and send a request to this donor.</p>}
        <ul className="mt-4 grid gap-4">
          {mine.map((n) => {
            const req = reqOf(n.requestId);
            const rec = s.recipients.find((r) => r.requestId === n.requestId && r.donorId === donorId);
            return (
              <li key={n.id} className="rounded-[12px] border-2 border-charcoal bg-paper p-3">
                <p className="text-sm text-charcoal-soft">On the lock screen</p>
                <p className="font-semibold">{PUSH_TEXT[n.kind]}</p>
                {req && (n.kind === 'request' || n.kind === 'closed') && (
                  <div className="mt-3 border-t border-charcoal/20 pt-3">
                    <p className="flex flex-wrap items-center gap-2">
                      <span>Needs</span><GroupChip group={req.groupNeeded} strong />
                      <span>{req.units} unit{req.units === 1 ? '' : 's'}, {req.urgency}, {req.place}</span>
                    </p>
                    <p className="mt-1 text-sm">Contact: {req.contactName}{req.note ? `. ${req.note}` : ''}</p>
                    {req.status !== 'open' ? (
                      <p className="mt-2 font-semibold">This request is {req.status === 'fulfilled' ? 'fulfilled' : 'cancelled'}. Thank you for being ready.</p>
                    ) : rec?.donatedOn ? (
                      <p className="mt-2 font-semibold">Donation recorded on {formatDate(rec.donatedOn)}.</p>
                    ) : (
                      <fieldset className="mt-2">
                        <legend className="text-sm font-semibold">Can you come?{rec?.response ? ` You said: ${LABEL[rec.response]}.` : ''}</legend>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {(['yes', 'later', 'no'] as const).map((r) => (
                            <button key={r} type="button" className={`btn ${rec?.response === r ? 'btn-primary' : 'btn-quiet'}`} aria-pressed={rec?.response === r}
                              onClick={() => update((x) => respond(x, req.id, donorId, r))}>{LABEL[r]}</button>
                          ))}
                        </div>
                      </fieldset>
                    )}
                  </div>
                )}
                {n.kind === 'thanks' && <p className="mt-2 text-sm">Your donation was recorded. Your next date is shown on the left.</p>}
                {n.kind === 'eligible' && <p className="mt-2 text-sm">Your waiting time has ended. You can be asked again.</p>}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
