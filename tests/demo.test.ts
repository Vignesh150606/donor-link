import { describe, expect, it } from 'vitest';
import { status } from '../src/domain';
import {
  PUSH_TEXT, closeRequest, markDonated, markRead, rankFor, registerDonor, respond, sendRequest, setUnavailable, skipDays,
  today, unread, validateRegistration, validateRequest, type RegistrationInput, type RequestInput,
} from '../src/demo/engine';
import { createDemo } from '../src/demo/seed';

// 13 Dec 2026, 11:30 IST
const CLOCK = Date.UTC(2026, 11, 13, 6, 0, 0);
const base = () => createDemo(CLOCK);
const bPlus: RequestInput = { groupNeeded: 'B+', units: 2, urgency: 'routine', place: 'Hostel A', contactName: 'Coordinator (fictional)', note: '' };
const ids = (r: { id: string }[]) => r.map((x) => x.id);

describe('demo seed', () => {
  it('uses the IST date for "today"', () => {
    expect(today(base())).toBe('2026-12-13');
  });
  it('contains only fictional people', () => {
    expect(base().donors.every((d) => d.name.endsWith('(fictional)'))).toBe(true);
  });
  it('has the donors the story relies on, with the expected statuses', () => {
    const s = base();
    const by = (id: string) => status(s.donors.find((d) => d.id === id)!, today(s));
    expect(by('d01')).toEqual({ kind: 'eligible' }); // Asha, woman, 220 days ago
    expect(by('d02')).toEqual({ kind: 'cooling_down', eligibleFrom: '2027-02-03' }); // Rahul, man, 40 days ago
    expect(by('d05')).toEqual({ kind: 'never_donated' });
  });
});

describe('ranking a B+ request for Hostel A', () => {
  const r = rankFor(base(), bPlus, false);
  it('ranks exact group in Hostel A first, longest since donation first, then compatible donors', () => {
    expect(ids(r.ranked)).toEqual(['d18', 'd01', 'd06', 'd14', 'd13', 'd04', 'd03', 'd16', 'd07']);
  });
  it('lists cooling-down donors separately, never ranked', () => {
    expect(ids(r.notAvailable)).toEqual(['d02', 'd10', 'd11', 'd19']);
    for (const id of ids(r.notAvailable)) expect(ids(r.ranked)).not.toContain(id);
  });
  it('blocks no-consent, unconfirmed import, blocked and unknown-group records', () => {
    const reason = (id: string) => r.blocked.find((b) => b.id === id)?.reason;
    expect(reason('d21')).toBe('no_consent');
    expect(reason('d22')).toBe('unconfirmed_import');
    expect(reason('d23')).toBe('unknown_group');
    expect(reason('d24')).toBe('blocked');
  });
  it('a donor who says "unavailable" drops out of the ranking', () => {
    const s = setUnavailable(base(), 'd18', '2026-12-30');
    const out = rankFor(s, bPlus, false);
    expect(ids(out.ranked)).not.toContain('d18');
    expect(ids(out.notAvailable)).toContain('d18');
  });
});

describe('sending a request', () => {
  it('sends only to people in the fresh ranking and skips cooling-down donors', () => {
    const res = sendRequest(base(), bPlus, ['d18', 'd02', 'd01'], false);
    expect(res.sent).toEqual(['d18', 'd01']);
    expect(res.skipped).toEqual(['d02']);
    expect(res.state.inbox.map((i) => [i.donorId, i.kind])).toEqual([['d18', 'request'], ['d01', 'request']]);
    expect(res.state.recipients).toHaveLength(2);
    expect(res.state.donors.find((d) => d.id === 'd18')!.recentContactCount).toBe(1);
  });
  it('does not contact the same donor again within 72 hours', () => {
    const first = sendRequest(base(), bPlus, ['d18'], false).state;
    expect(ids(rankFor(first, bPlus, false).ranked)).not.toContain('d18');
    const again = sendRequest(first, bPlus, ['d18'], false);
    expect(again.sent).toEqual([]);
    expect(again.skipped).toEqual(['d18']);
  });
  it('a confirmed critical request may pass the 72 hour cap, but never a cooling-down donor', () => {
    const first = sendRequest(base(), bPlus, ['d18'], false).state;
    const critical = { ...bPlus, urgency: 'critical' as const };
    const res = sendRequest(first, critical, ['d18', 'd02'], true);
    expect(res.sent).toEqual(['d18']);
    expect(res.skipped).toEqual(['d02']);
    // Critical without confirmation does not pass the cap.
    expect(sendRequest(first, critical, ['d18'], false).sent).toEqual([]);
  });
  it('rejects a request that fails validation', () => {
    expect(() => sendRequest(base(), { ...bPlus, units: 0 }, ['d18'], false)).toThrow(RangeError);
  });
});

describe('request validation', () => {
  it('accepts a good request', () => expect(validateRequest(bPlus)).toBeNull());
  it.each([
    [{ units: 0 }, 'Units must be a whole number from 1 to 10.'],
    [{ units: 11 }, 'Units must be a whole number from 1 to 10.'],
    [{ units: 1.5 }, 'Units must be a whole number from 1 to 10.'],
    [{ place: '  ' }, 'Enter the place where blood is needed.'],
    [{ contactName: '' }, 'Enter a contact name.'],
    [{ note: 'x'.repeat(141) }, 'The note can be at most 140 characters.'],
  ])('rejects %j', (patch, message) => {
    expect(validateRequest({ ...bPlus, ...patch })).toBe(message);
  });
});

describe('responses, donations and closing', () => {
  const sent = sendRequest(base(), bPlus, ['d18', 'd01'], false);
  const { requestId } = sent;

  it('records a donor response', () => {
    const s = respond(sent.state, requestId, 'd01', 'yes');
    expect(s.recipients.find((r) => r.donorId === 'd01')!.response).toBe('yes');
    expect(s.recipients.find((r) => r.donorId === 'd18')!.response).toBeNull();
  });
  it('marking a donation starts the waiting time and sends a thank-you', () => {
    const s = markDonated(sent.state, requestId, 'd01');
    const asha = s.donors.find((d) => d.id === 'd01')!;
    expect(status(asha, today(s))).toEqual({ kind: 'cooling_down', eligibleFrom: '2027-04-13' });
    expect(s.inbox.at(-1)).toMatchObject({ donorId: 'd01', kind: 'thanks', requestId });
    expect(s.recipients.find((r) => r.donorId === 'd01')).toMatchObject({ response: 'yes', donatedOn: '2026-12-13' });
  });
  it('marking the same donation twice changes nothing', () => {
    const once = markDonated(sent.state, requestId, 'd01');
    expect(markDonated(once, requestId, 'd01')).toBe(once);
  });
  it('closing tells only people who have not donated', () => {
    const donated = markDonated(sent.state, requestId, 'd01');
    const closed = closeRequest(donated, requestId, 'fulfilled');
    expect(closed.requests[0]!.status).toBe('fulfilled');
    expect(closed.inbox.filter((i) => i.kind === 'closed').map((i) => i.donorId)).toEqual(['d18']);
    expect(closeRequest(closed, requestId, 'cancelled')).toBe(closed);
  });
  it('tracks unread notifications', () => {
    expect(unread(sent.state, 'd01')).toBe(1);
    expect(unread(markRead(sent.state, 'd01'), 'd01')).toBe(0);
    expect(unread(markRead(sent.state, 'd01'), 'd18')).toBe(1);
  });
});

describe('skipping ahead', () => {
  it('moves the clock and tells donors whose waiting time has ended', () => {
    const s = skipDays(base(), 52);
    expect(today(s)).toBe('2027-02-03');
    expect(s.inbox.filter((i) => i.kind === 'eligible').map((i) => i.donorId).sort()).toEqual(['d02', 'd17', 'd19']);
  });
  it('does not notify donors who are still waiting', () => {
    const s = skipDays(base(), 10);
    expect(s.inbox).toEqual([]);
  });
  it('rejects a skip outside 1 to 400 days', () => {
    expect(() => skipDays(base(), 0)).toThrow(RangeError);
    expect(() => skipDays(base(), 401)).toThrow(RangeError);
  });
});

describe('push text', () => {
  it('depends only on the kind and never names a group, place or person', () => {
    for (const text of Object.values(PUSH_TEXT)) {
      expect(text).not.toMatch(/\b(AB|A|B|O)[+-]/);
      expect(text).not.toMatch(/positive|negative|hostel|block|fictional/i);
    }
    expect(Object.keys(PUSH_TEXT).sort()).toEqual(['closed', 'eligible', 'request', 'thanks']);
  });
});

describe('registration', () => {
  const reg: RegistrationInput = {
    name: 'Zoya', bloodGroup: 'B+', sex: 'female', area: 'Hostel A', lastDonationOn: '2026-02-16',
    consentStore: true, consentContact: true, consentNotify: true,
  };
  it('adds a fictional donor who can then be ranked, first because she waited longest', () => {
    const { state, donorId } = registerDonor(base(), reg);
    expect(donorId).toBe('d25');
    expect(state.donors.at(-1)!.name).toBe('Zoya (fictional)');
    expect(ids(rankFor(state, bPlus, false).ranked)[0]).toBe('d25'); // 300 days since donation
  });
  it('keeps a donor without consent to be contacted on the list but never ranks them', () => {
    const { state } = registerDonor(base(), { ...reg, consentContact: false });
    expect(ids(rankFor(state, bPlus, false).ranked)).not.toContain('d25');
    expect(rankFor(state, bPlus, false).blocked).toContainEqual({ id: 'd25', reason: 'no_consent' });
  });
  it('a donor who is still in the waiting time is registered but not rankable', () => {
    const { state } = registerDonor(base(), { ...reg, lastDonationOn: '2026-12-01' });
    expect(ids(rankFor(state, bPlus, false).notAvailable)).toContain('d25');
  });
  it('does not repeat the (fictional) label', () => {
    expect(registerDonor(base(), { ...reg, name: 'Zoya (fictional)' }).state.donors.at(-1)!.name).toBe('Zoya (fictional)');
  });
  it.each([
    [{ name: '  ' }, 'Enter a name of 1 to 40 characters. Use a made-up name in this demo.'],
    [{ area: '' }, 'Choose your area.'],
    [{ lastDonationOn: '2026-12-14' }, 'That date is in the future. Enter the day you actually donated.'],
    [{ lastDonationOn: '2026-02-30' }, 'Enter the date as a real calendar date.'],
    [{ consentStore: false }, 'We can only register you if you agree to us keeping these details.'],
  ])('rejects %j', (patch, message) => {
    expect(validateRegistration({ ...reg, ...patch }, '2026-12-13')).toBe(message);
    expect(() => registerDonor(base(), { ...reg, ...patch })).toThrow(RangeError);
  });
  it('accepts never donated and unknown group', () => {
    expect(validateRegistration({ ...reg, lastDonationOn: '', bloodGroup: null }, '2026-12-13')).toBeNull();
  });
});
