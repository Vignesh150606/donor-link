# Assumptions

Choices made without asking, so you can overrule them. Newest at the bottom. Phase 0 entries below.

| ID | Assumption | Why | Phase |
|---|---|---|---|
| A-01 | One package, no monorepo; folders `src/domain`, `src/web`, `src/worker` | Simplest thing that keeps domain logic shared | 0 |
| A-02 | Fonts are self-hosted WOFF2 (Young Serif, Atkinson Hyperlegible Next) | Offline, no third-party request, no IP leak | 0 |
| A-03 | Push carries an encrypted payload with **only a kind code** (`request`, `closed`, `thanks`, `eligible`); fallback is payload-less with one neutral line | The brief needs four texts but no content in pushes (DISCREPANCIES D-08) | 0 |
| A-04 | Push chunk size is a setting, start at 10, ceiling 25; daily cron capped at 25 and runs at 01:30 UTC (07:00 IST) | Free plan: 50 subrequests, 50 D1 queries, 10 ms CPU; encryption cost unmeasured | 0 |
| A-05 | Eligibility rule = later of calendar months (clamped) and 90/120 days; "prefer not to say" uses 4 months / 120 days | Brief's "unknown uses the longer interval"; stricter-of-two for safety | 0 |
| A-06 | `donors.next_eligible_on` is a cache; the server recomputes before every send | Never trust a stored date for a safety rule | 0 |
| A-07 | Session cookie `__Host-dl_session`, opaque random token, only its hash stored, 14-day sliding expiry | Revocable, no JWT in the browser | 0 |
| A-08 | "Delete my data" hard-deletes the donor row, subscriptions, inbox; audit log keeps "deleted donor" in place of identity | DPDP erasure plus accountability for admin actions | 0 |
| A-09 | Donors with unknown blood group are never targeted by requests | Brief; avoids wrong-group sends | 0 |
| A-10 | Imported donors are `imported_unconfirmed`: no push, no request inbox, until they sign in and give consent | Brief; DPDP consent | 0 |
| A-11 | English only until the buffer; all strings go through one dictionary from Phase 1 | Tamil is should-have; this makes it cheap | 0 |
| A-12 | Default settings: interval men 3 months / women 4 months; min weight 45 kg; contact cap 1 per 72 h; quiet hours 22:00-07:00 IST; low-stock threshold 3 donors per group | From the brief; all editable in Settings | 0 |
| A-13 | Public GitHub repo only if you say so; nothing is pushed by me | Outward-facing action | 0 |
| A-14 | Facts from foreign blood services (UK, Australia) are `primary` for "this page says this", with a visible country note; Indian-specific numbers from summaries are `secondary` | The Indian official sites were unreachable | 1 |
| A-15 | Brief myths with no readable source were dropped rather than written from memory (D-19) | "Never show an unsourced number" | 1 |
| A-16 | UI strings are written in the components, not in one dictionary; awareness text is in `src/content/awareness.ts` | A full dictionary for ~100 strings was not worth the time before the demo; Tamil is should-have and can extract strings then | 1 |
| A-17 | The need-clock in the hero is an estimate from WHO India's 14.6 million units a year | Derived figure, labelled as an estimate (QUESTIONS Q5 default) | 1 |
| A-18 | The display font (Young Serif) is copied into `public/fonts` and preloaded with `font-display: block`; body font comes from `@fontsource` | Measured CLS 0.11 with swap, 0.001 with preload and block | 1 |
| A-19 | No React Router yet; the home page is one page with anchors | Smallest thing that works; router arrives with `/demo` in Phase 2 | 1 |
| A-25 | `next_eligible_on` column exists but is never written; the server computes status from dates on every request | A stored cache could go stale when intervals change; the 50-queries-per-call limit rules out bulk recompute | 3 |
| A-26 | Donor deletion also deletes their donations and removes their user row; the audit log keeps only the numeric id | DPDP erasure; monthly counts lose those donations | 3 |
| A-27 | Quiet hours are refused (409), not queued; the coordinator sends after 07:00 | PLAN "flag, not queue"; no cron yet | 3 |
| A-28 | SQL uses `INSERT ... SELECT ... WHERE id IN (...)` with at most 80 ids per call | D1 allows 100 bound values per statement | 3 |
| A-30 | Closed and thank-you pushes are service messages, not asks, so they may reach cooling-down donors who ticked notifications; they follow quiet hours | The "never contacted" rule is about requests to donate (D-37) | 4 |
| A-31 | The push payload is `{"k":"<kind>"}` and the words live in `public/sw.js` | PLAN default (c): a payload-less push cannot say which of four texts to show | 4 |
| A-29 | The Register buttons on the awareness site keep pointing at `#how` until real Google sign-in is tried with the owner's client ID | Sending visitors to a sign-in that has never worked is worse than a page that says registration opens soon | 3 |
| A-20 | Unavailable-until and eligible-from dates are inclusive: the donor is available ON that date | One rule for every date in the engine | 1 |
| A-21 | No router library: `src/main.tsx` picks the page from `location.pathname` (`/` or `/demo`), and the demo is a lazy chunk | Two pages; PLAN said React Router but it adds a dependency for no gain yet. Revisit in Phase 3 when `/app` and `/admin` arrive | 2 |
| A-22 | The demo keeps its state in memory (no localStorage); reloading resets | Simplest; nothing fictional is ever stored on a device | 2 |
| A-23 | The demo has its own clock ("Skip ahead 30 days") so the "eligible again" notification can be shown | Otherwise that feature could not be demonstrated | 2 |
| A-24 | Playwright uses the installed Chrome (`channel: chrome`) so no browser download is needed | Fewer moving parts on a student laptop; the fallback is `$env:PW_CHANNEL = 'chromium'` after `pnpm exec playwright install chromium` | 2 |
