# DonorLink: Plan (Phase 0)

Written 2026-12-06. Deadline 2026-12-24 16:00 IST. Limits below were read from Cloudflare's docs on
2026-12-06 (details and URLs in RESEARCH.md). Anything marked **UNVERIFIED** has not been tested.

## 1. Shape of the system

```
 Phone / laptop (installable PWA)
   |
   |  every static file                          only /api/*
   v                                             v
 Workers Static Assets  --run_worker_first=["/api/*"]-->  Worker (stateless, one file per route group)
   /          awareness hub (static)                        auth      Google ID token -> opaque session cookie
   /demo      whole app on a local adapter (no network)     domain/   pure rules (shared with the browser)
   /app /admin  live adapter -> /api/*                      repo/     interfaces -> D1 implementation
   sw.js      caches static files + handles push            notify/   NotificationSender -> Web Push sender
                                                            D1 + one daily Cron (reminders)
```

One package, one build, three modes: `/` (static), `/demo` (local data), `/app` (live, Google login).
A single `DataAdapter` interface has two implementations (local, API).

```
src/domain/    pure TypeScript, no I/O: nextEligibleDate, status, compatibleDonorGroups, rankDonors, caps
src/content/   awareness.ts (typed, sourced facts), strings
src/config/    brand.ts (name, tagline, colours)
src/web/       React + Vite + Tailwind + React Router (route-level code splitting)
src/worker/    API routes, auth, repo (D1), notify (Web Push)
migrations/    versioned D1 SQL
docs/  tests/  e2e/
```

## 2. Decisions and why

| Decision | Why | Risk / how checked |
|---|---|---|
| Home page is static; prerender only if it is simple | WhatsApp previews need only static meta tags in `index.html`, so a plain SPA already shares well. Prerendering only improves first paint and SEO. | Try a small Vite SSR build script in Phase 1; if it costs more than half a day, ship the SPA with a hand-written hero shell. |
| Worker runs for `/api/*` only (`assets.run_worker_first = ["/api/*"]`) | Static requests are free and unlimited and never touch the Worker quota. | When the daily Worker quota runs out, `/api/*` returns 429 and static still serves. The client maps 429/5xx/1027 to a "busy" banner linking to `/demo`. Precedence with SPA fallback is **UNVERIFIED**: test in Phase 2. |
| **Push carries only a kind code** | The brief needs four different texts ("Blood request: tap to view", "Request closed", a thank-you, "You're eligible to donate again"), so a payload-less push cannot tell the service worker which to show. Default: an **encrypted payload holding only a kind code** (`request`, `closed`, `thanks`, `eligible`). No group, place or name, so it stays content-free. Needs RFC 8291 encryption (PushForge, or about 80 lines of our own WebCrypto). Fallback: payload-less push, one neutral line for every kind (a logged deviation). Options compared in RESEARCH 3. | **UNVERIFIED**, decided in Phase 4: iOS delivery, and whether encryption fits the 10 ms CPU limit. |
| Fan-out in small chunks (a setting: start at 10, ceiling 25) | Free plan: 50 external subrequests, 50 D1 queries, 10 ms CPU per invocation. Encrypting each push (ECDH, HKDF, AES-GCM) may cost about a millisecond of CPU, so 25 per call could exceed 10 ms. | The browser calls `/send` repeatedly (idempotent via `sent_at`). WebCrypto CPU cost is **UNVERIFIED**: measure on first deploy, then raise the chunk size. |
| Eligible date = later of (calendar months with month-end clamp, day count 90/120) | NBTC wording is "3 months (90 days)" and "4 months (120 days)". Calendar months alone can be 89 days. See DISCREPANCIES D-01 and QUESTIONS Q1. | Exact dates in RESEARCH.md become test cases. |
| Stored `next_eligible_on` is a cache only | Needed for indexing and sorting. The server recomputes with the pure function before every send. | Recomputed on any interval-setting change. |
| Admin = email in `ADMIN_EMAILS`, rechecked per request | No role table to get out of sync. | Tested: removing an email removes access on the next request. |
| Kill switch `LIVE_MODE` | Row in `settings` (read with a 30 s in-isolate cache) plus an env-var fallback editable in the dashboard. | If the Worker itself is over quota the flag cannot be read, so the client-side degrade path is the real safety net. |
| One daily Cron at 01:30 UTC (07:00 IST) | Releases sends queued during quiet hours and sends "eligible again" reminders, sharing one cap of 25 per run. | Without cron the fallback is "flag, not queue": a quiet-hours request is flagged for the admin to send after 07:00. |

## 3. Data model (small; all tables carry `org_id` default 1)

| Table | Key columns | Indexes |
|---|---|---|
| `users` | id, google_sub, email, name, status (active/blocked/deleted), last_seen_at | unique google_sub, unique email |
| `donors` | user_id, phone (E.164), blood_group (null = unknown), sex_for_interval, area, department, year, self_reported_last_on, next_eligible_on, consent_store_at / consent_contact_at / consent_notify_at, consent_version, notify_muted_until, unavailable_until, state (active / imported_unconfirmed / deleted), import_batch_id | unique (org_id, phone); (org_id, blood_group, next_eligible_on); (org_id, area) |
| `donations` | id, donor_id, donated_on (IST date), kind (camp/hospital/emergency), request_id, verified, recorded_by | (donor_id, donated_on desc); unique (donor_id, donated_on, kind) |
| `requests` | id, group_needed, units, urgency, place, needed_by, contact_name, contact_phone, note (140), status (open/fulfilled/cancelled), created_by | (org_id, status, created_at desc) |
| `request_recipients` | request_id, donor_id, sent_at, channel (push/inbox), push_result, response (yes/no/later), responded_at, donated_at | PK (request_id, donor_id); (donor_id, sent_at desc) |
| `push_subscriptions` | id, donor_id, endpoint, p256dh, auth, last_ok_at | unique endpoint; (donor_id) |
| `notifications_inbox` | id, donor_id, request_id, kind, created_at, read_at | (donor_id, created_at desc) |
| `audit_log` | id, at, actor_user_id, action, target_type, target_id, detail | (org_id, at desc) |
| `sessions` | token_hash (PK), user_id, expires_at | (expires_at) for lazy cleanup |
| `settings` | org_id, key, value | PK (org_id, key) |
| `group_counts` | org_id, blood_group, total | PK; incremental counter (scale seam) |

Rules: keyset pagination (30 rows); lazy bounded cleanup of old requests, sessions and dead
subscriptions; "Delete my data" hard-deletes the donor and the audit log keeps "deleted donor".

## 4. Free-tier budget (500 donors, 10 requests/month, 40 notifications each)

| Resource | Free limit (read 2026-12-06) | Expected use | Share |
|---|---|---|---|
| Static requests | free and unlimited | any | 0 |
| Worker requests | 100,000/day | about 1,100/day (donors 500 x 8 opens x 4 calls = 16k/month; 5 admins about 15k/month; 400 pushes) | about 1% |
| D1 rows written | 100,000/day | about 3,000/month for requests and donations, including index writes; the one-off registration burst (500 donors x about 6 rows) is about 3,000 in a day; camp mode (50 donors) under 500 | 3% worst day |
| D1 rows read | 5,000,000/day | admin directory scan 500 rows x 100 loads/day = 50,000 | 1% |
| D1 storage | 500 MB per database | under 5 MB | 1% |
| Push sends | no platform cap | 400/month = 16 chunk calls | n/a |
| Cron | 5 per account | 1 daily trigger | 20% |

The daily quotas are about 100x more than needed. **The per-invocation limits shape the design**:
10 ms CPU (including cron), 50 external subrequests, 50 D1 queries. So: every handler uses at most a
handful of queries via `db.batch()` (one batch counts as one query); push fan-out is a small
chunk per call (start at 10, ceiling 25); the daily cron sends at most 25 per run.

## 5. Scale path (documented in Phase 5 as docs/SCALING.md; nothing built now)

| Piece | v1 | Breaks first at | Change |
|---|---|---|---|
| Push fan-out | browser-driven chunks of 10 to 25 | about 1,000 recipients (40 to 100 calls, admin must keep the tab open) | queue + consumers, idempotent sends, retries |
| D1 writes/reads | one free D1 database | about 100x (camp days, imports) | paid plan, or another SQL database behind the repository interface |
| Worker requests | 100k/day | about 100x | paid plan (flat monthly fee, price to verify), caching of admin reads |
| Admin queries | indexed, keyset-paged | 10x donors with unindexed search | search index, cached counters (`group_counts` seam) |
| Second college | `org_id` everywhere | needs per-org config UI | settings per org, org-scoped admin list |

## 6. Phases (IST)

| Phase | By | Done means |
|---|---|---|
| 1 | Dec 10 | Scaffold, brand config, design system, **complete awareness home page**, shared domain logic with tests, source-required content test. Lint, types, tests, build pass; Lighthouse and 375 px checks; three screenshot widths. |
| 2 | Dec 13 | Full `/demo` (donor and admin, simulated notifications, switch/reset), one Playwright story, `DEPLOY.md` for a free no-card Cloudflare deploy. **Safe submission fallback.** |
| 3 | Dec 16 | Live backend: D1 migrations, Google auth, registration, directory, requests, responses, donations, camp mode, CSV, audit log, LIVE_MODE, health page. If not solid by Dec 16, recommend demo-only. |
| 4 | Dec 18 | Web Push end to end, optional cron reminders, PWA hardening with the no-API-cache test, **real-device script** (Android + iPhone). iOS push is not claimed until the owner confirms. |
| 5 | Dec 20 | Accessibility pass, privacy/terms/safety pages, SCALING.md, LAUNCH_CHECKLIST.md, SUBMISSION.md, REEL_SCRIPT.md. Nothing deployed or submitted by Claude. |
| Buffer | Dec 21-23 | Cut order if late: Tamil, cron reminders, CSV import, then (never) awareness content or demo polish. |

## 7. Quality gates

- Tests follow the brief: Vitest (engine, visibility, consent, caps, content), Playwright (demo
  story, PWA cache), Worker/D1 integration (Phase 3).
- **Content test fails the build** when any awareness item lacks a source URL, a `lastVerified`
  date, **or has status other than `primary` or `derived`**. A link that exists but was never read
  does not pass. (Items we can only support from a secondary summary need an explicit
  `reviewNote` and an entry in NEEDS_HUMAN_REVIEW.md.)
- Every documented command is run once in Windows PowerShell 5.1 before a phase closes.
