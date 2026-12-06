import { describe, expect, it } from 'vitest';
import { rankDonors, type Candidate } from '../src/domain';

const today = '2026-12-06';
const now = new Date('2026-12-06T06:00:00Z');
const base: Candidate = {
  id: 'x', bloodGroup: 'O+', sex: 'male', state: 'active', consentContact: true, consentNotify: true,
  hasPushSubscription: true, recentContactCount: 0, area: 'Hostel A',
};
const c = (over: Partial<Candidate> & { id: string }): Candidate => ({ ...base, ...over });
const opts = { contactCapHours: 72 };
const req = { groupNeeded: 'B+' as const, area: 'Hostel A', urgency: 'urgent' as const };

describe('rankDonors', () => {
  it('ranks exact group before compatible, then same area, then fewest contacts, then longest since donation', () => {
    const result = rankDonors(
      [
        c({ id: 'compat-near', bloodGroup: 'O+', area: 'Hostel A' }),
        c({ id: 'exact-far', bloodGroup: 'B+', area: 'Hostel Z' }),
        c({ id: 'exact-near-busy', bloodGroup: 'B+', area: 'Hostel A', recentContactCount: 3 }),
        c({ id: 'exact-near-fresh', bloodGroup: 'B+', area: 'Hostel A', recentContactCount: 0, lastDonationOn: '2026-01-01' }),
        c({ id: 'exact-near-never', bloodGroup: 'B+', area: 'Hostel A', recentContactCount: 0 }),
      ],
      req, today, now, opts,
    );
    expect(result.ranked.map((r) => r.id)).toEqual([
      'exact-near-never', // never donated = longest since
      'exact-near-fresh',
      'exact-near-busy',
      'exact-far',
      'compat-near',
    ]);
    expect(result.ranked.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5]);
  });

  it('only returns compatible groups; incompatible and unknown groups are blocked', () => {
    const r = rankDonors(
      [c({ id: 'a', bloodGroup: 'A+' }), c({ id: 'u', bloodGroup: null }), c({ id: 'o', bloodGroup: 'O-' })],
      req, today, now, opts,
    );
    expect(r.ranked.map((x) => x.id)).toEqual(['o']);
    expect(r.blocked).toEqual(expect.arrayContaining([{ id: 'a', reason: 'incompatible' }, { id: 'u', reason: 'unknown_group' }]));
  });

  it('cooling-down and unavailable donors are never ranked, with no override even for Critical', () => {
    const donors = [
      c({ id: 'cool', bloodGroup: 'B+', lastDonationOn: '2026-11-20' }),
      c({ id: 'away', bloodGroup: 'B+', unavailableUntil: '2026-12-20' }),
      c({ id: 'ok', bloodGroup: 'B+' }),
    ];
    for (const urgency of ['routine', 'urgent', 'critical'] as const) {
      const r = rankDonors(donors, { ...req, urgency }, today, now, { contactCapHours: 72, criticalConfirmed: true });
      expect(r.ranked.map((x) => x.id)).toEqual(['ok']);
      expect(r.notAvailable.map((x) => [x.id, x.status.kind])).toEqual([['away', 'unavailable'], ['cool', 'cooling_down']]);
    }
  });

  it('never selects deleted, blocked, unconfirmed-import or no-consent donors', () => {
    const r = rankDonors(
      [
        c({ id: 'del', state: 'deleted' }), c({ id: 'blk', state: 'blocked' }),
        c({ id: 'imp', state: 'imported_unconfirmed' }), c({ id: 'nc', consentContact: false }),
      ],
      req, today, now, opts,
    );
    expect(r.ranked).toHaveLength(0);
    expect(r.blocked.map((b) => b.reason).sort()).toEqual(['blocked', 'deleted', 'no_consent', 'unconfirmed_import']);
  });

  it('applies the 72 hour contact cap, which only a confirmed Critical request can pass', () => {
    const recent = c({ id: 'recent', lastContactedAt: '2026-12-04T07:00:00Z' }); // 47 h ago
    const older = c({ id: 'older', lastContactedAt: '2026-12-03T05:00:00Z' }); // 73 h ago
    expect(rankDonors([recent, older], req, today, now, opts).ranked.map((x) => x.id)).toEqual(['older']);
    expect(rankDonors([recent], req, today, now, opts).blocked).toEqual([{ id: 'recent', reason: 'contact_cap' }]);
    // Critical alone is not enough: the admin must confirm.
    const crit = { ...req, urgency: 'critical' as const };
    expect(rankDonors([recent], crit, today, now, opts).ranked).toHaveLength(0);
    expect(rankDonors([recent], crit, today, now, { ...opts, criticalConfirmed: true }).ranked).toHaveLength(1);
    // Confirmation is ignored for a non-critical request.
    expect(rankDonors([recent], req, today, now, { ...opts, criticalConfirmed: true }).ranked).toHaveLength(0);
  });

  it('flags who cannot get a push so the admin can call or WhatsApp', () => {
    const r = rankDonors(
      [
        c({ id: 'push' }),
        c({ id: 'nosub', hasPushSubscription: false }),
        c({ id: 'nonotify', consentNotify: false }),
        c({ id: 'muted', notifyMutedUntil: '2026-12-10' }),
      ],
      { groupNeeded: 'O+', urgency: 'urgent' }, today, now, opts,
    );
    const reach = Object.fromEntries(r.ranked.map((x) => [x.id, x.pushReachable]));
    expect(reach).toEqual({ push: true, nosub: false, nonotify: false, muted: false });
  });

  it('gives each row plain-language reasons', () => {
    const r = rankDonors([c({ id: 'a', bloodGroup: 'B+', lastDonationOn: '2026-06-01' })], req, today, now, opts);
    expect(r.ranked[0]?.reasons).toEqual([
      'Exact match (B+)', 'Same area (Hostel A)', 'Not asked recently', 'Last donated 188 days ago',
    ]);
  });
});
