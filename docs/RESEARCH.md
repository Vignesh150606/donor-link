# Research (Phase 0)

Date of research: **2026-12-06**. Scope is deliberately small: only what the plan depends on.

Status legend: **PRIMARY** = read the official page this session. **SECONDARY** = read a summary by
someone else. **UNVERIFIED** = not read, or could not be read.

Method note: pages were read through a web-fetch helper and the in-app browser. Search snippets
alone are never treated as verification.

## 1. NBTC whole-blood rules and the next-eligible-date rule

### 1.1 What could and could not be verified

The brief asks for re-verification against NBTC / MoHFW primary sources. **That was only partly
possible.**

- `https://nbtc.naco.gov.in/` refused the connection (ECONNREFUSED) on 2026-12-06. No NBTC PDF could
  be opened.
- The CDSCO page that search results suggested (`Blood Centre Division_FAQs.pdf`) was downloaded and
  read: it covers **blood-centre licensing only**, not donor eligibility. It is not cited anywhere.
- Best available evidence is a SECONDARY summary: slides by an AFMC Pune transfusion-medicine
  faculty member titled "Revised NBTC guidelines for blood donor selection and blood donor deferral,
  June 01 2017" (https://www.slideshare.net/slideshow/blood-donor-selection-guidelines-2017/182369567).
  A search snippet from a court filing also says the NBTC Governing Body approved the guideline on
  2017-06-01 and the document is dated 2017-10-11 (UNVERIFIED; snippet only).
- WHO's "Who can give blood" page was read (PRIMARY, but international, not Indian rules):
  https://www.who.int/campaigns/world-blood-donor-day/who-can-give-blood

| Item | Brief says | Evidence found | Status |
|---|---|---|---|
| Whole-blood interval | men 3 months, women 4 months | Slides: "once in three months (90 days) for males and four months (120 days) for females" | SECONDARY, matches brief |
| Drugs and Cosmetics Rules interval | not mentioned | Search snippets of the rules text: "not more than once in three months", no sex split. Current gazetted text not read. | UNVERIFIED. If true, NBTC is stricter for women. We follow the stricter rule. |
| Age | 18-65; first-time not above 60; apheresis 18-60 | Same in slides. WHO: 18-65. | SECONDARY |
| Haemoglobin | at least 12.5 g/dL | Slides: 12.5 for both sexes. **WHO: 12.0 F / 13.0 M** | SECONDARY; sources disagree |
| Weight | 45 kg for 350 ml; above 55 kg for 450 ml; 50 kg apheresis | Slides: same. **WHO: at least 50 kg**, with 45 kg accepted in some countries for 350 ml | SECONDARY; sources disagree |
| Pre-donation checks | Hb, BP, pulse, temperature, weight | Slides: pulse 60-100 regular; BP 100-140 / 60-90; afebrile | SECONDARY |

**Consequence for the app:** the interval is the only automated medical rule. Everything else is
declaration plus information, and the minimum weight is configurable (default 45 kg). The safest
wording where sources disagree is used on every page (e.g. "many blood banks ask for 50 kg").

### 1.2 Temporary deferrals (information page only, never automated)

From the same secondary slides unless stated. WHO differs where noted. All go to
NEEDS_HUMAN_REVIEW.md.

| Situation | NBTC 2017 (secondary) | WHO (primary) |
|---|---|---|
| Malaria | 3 months after recovery | not on page |
| Dengue / chikungunya | 6 months after recovery | not on page |
| Typhoid | 12 months after recovery | not on page |
| Major / minor surgery | 12 / 6 months after recovery | not on page |
| Received a transfusion | 12 months | not on page |
| Tooth extraction | 6 months | **minor dental work 24 hours; major one month** |
| Tattoo, piercing, acupuncture | 12 months | **tattoo 6 months** |
| After delivery | 12 months | **at least 9 months and until 3 months after weaning** |
| Vaccines | non-live 14 days; live 28 days; some 1 year | not on page |
| Pregnancy / breastfeeding | defer | defer |

### 1.3 The next-eligible-date rule (proposed; owner decides in QUESTIONS Q1)

The brief asks for calendar months with month-end clamping. NBTC states the interval as months
**and** days. These disagree by a day in common cases (calendar months can be 89 days), and a day
too early breaks the promise that cooling-down donors are never contacted. Proposed rule:

> `eligibleFrom = the LATER of (a) lastDonation + N calendar months, clamped to the last day of the
> target month, and (b) lastDonation + D days`, where N/D = 3/90 for men and 4/120 for women and for
> "prefer not to say". All dates are IST calendar dates. A donor is eligible **on** `eligibleFrom`
> (inclusive). A last-donation date after today (IST) is rejected.

Worked examples (computed 2026-12-06; these become the first unit tests):

| Sex | Last donation | +N months (clamped) | +D days | eligibleFrom |
|---|---|---|---|---|
| M | 2026-11-30 | 2027-02-28 | 2027-02-28 | **2027-02-28** (the brief's example) |
| M | 2027-01-31 | 2027-04-30 (89 d) | 2027-05-01 | **2027-05-01** (day count wins) |
| M | 2027-02-01 | 2027-05-01 (89 d) | 2027-05-02 | **2027-05-02** (day count wins) |
| M | 2027-11-30 | 2028-02-29 (91 d, leap) | 2028-02-28 | **2028-02-29** |
| M | 2026-12-06 | 2027-03-06 | 2027-03-06 | **2027-03-06** |
| F | 2026-10-31 | 2027-02-28 | 2027-02-28 | **2027-02-28** |
| F | 2027-01-31 | 2027-05-31 | 2027-05-31 | **2027-05-31** |
| F | 2027-10-31 | 2028-02-29 (121 d) | 2028-02-28 | **2028-02-29** |
| Unknown / not stated | 2027-06-30 | 2027-10-30 | 2027-10-28 | **2027-10-30** |

If the owner prefers calendar months only, the rows where day count wins change by one day.

## 2. Cloudflare free-tier limits (PRIMARY, read 2026-12-06)

Pages: https://developers.cloudflare.com/workers/platform/limits/ ,
https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/ ,
https://developers.cloudflare.com/workers/static-assets/binding/ ,
https://developers.cloudflare.com/workers/static-assets/routing/worker-script/ ,
https://developers.cloudflare.com/d1/platform/pricing/ ,
https://developers.cloudflare.com/d1/platform/limits/ ,
https://developers.cloudflare.com/workers/configuration/cron-triggers/ ,
https://developers.cloudflare.com/changelog/post/2026-02-11-subrequests-limit/

| Limit (Workers Free) | Value |
|---|---|
| Worker requests | 100,000/day, resets 00:00 UTC; over limit returns Error 1027 |
| CPU time | 10 ms per HTTP request **and per Cron invocation** |
| Subrequests per invocation | 50 external; 1,000 to Cloudflare services (changelog 2026-02-11) |
| D1 queries per invocation | **50** (D1 limits page). Whether these share the 1,000 internal bucket is unclear. A `db.batch()` counts as one query. |
| Parallel outgoing connections | 6 per request |
| Static assets | requests are free and unlimited; 20,000 files per version; 25 MiB per file |
| `run_worker_first` | boolean or array of globs (max 100); `!` prefix = exclude and wins; key is `assets.run_worker_first` |
| Quota exhausted | requests matched by `run_worker_first` get **HTTP 429**; they do not fall back to assets. Excluded or unmatched paths still serve static files. |
| D1 | 5,000,000 rows read/day; 100,000 rows written/day; 5 GB account, 500 MB per database; 10 databases; 100 bound parameters per query; an indexed write adds one written row |
| Cron Triggers | 5 per account; 15 min wall time; free CPU 10 ms |

Not found (UNVERIFIED): minimum Wrangler/compat version for `run_worker_first`; D1 batch size limit;
cron minimum frequency; precedence between `not_found_handling = "single-page-application"` and
`run_worker_first`. The last one is tested first in Phase 2.

## 3. Web Push on Workers

- `web-push` (the common Node library) depends on Node-only crypto and does not run on Workers
  (reported as web-push-libs/web-push issue 718; SECONDARY).
- iOS and iPadOS 16.4+ support Web Push **for web apps added to the Home Screen**, and permission
  must be requested from a user gesture such as a button tap (PRIMARY: WebKit, 2023-02-16,
  https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/). The post does not say
  whether a Safari-tab site can subscribe (other sources say it cannot); the install guide treats
  Home Screen as required. Subscriptions that return 404/410 are deleted.
- **The brief needs four push texts** ("Blood request: tap to view", "Request closed", a thank-you,
  "You're eligible to donate again"), so the push must tell the service worker which one to show.
  Options:
  (a) payload-less push with one neutral line for every kind (deviates from the brief; would be
  logged);
  (b) payload-less, and the service worker fetches the latest inbox kind from `/api` (a Worker
  request per push, needs the session cookie, risky on iOS which wants a notification shown
  promptly, and the no-API-cache test must then cover the service worker's own fetches);
  (c) an **encrypted payload that carries only a kind code**: no group, place or name, so it stays
  content-free. Needs RFC 8291 encryption: `@pushforge/builder` (MIT, README claims zero
  dependencies and Workers support, 67 stars, 4 KB payload limit; PRIMARY for the README only, npm
  page 403, version and release date unknown) or about 80 lines of our own WebCrypto code (ECDH,
  HKDF, AES-128-GCM, plus an ES256 VAPID JWT).
  **Default: (c). Fallback: (a).** **UNVERIFIED**, decided by the Phase 4 device test: iOS
  delivery, and whether per-push encryption fits the 10 ms CPU limit.

## 4. DPDP Act 2023 and Rules 2025

- PRIMARY (PIB, MeitY release, posted 2025-11-14, https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190014):
  Rules notified; **18-month phased** compliance; **standalone, clear consent notices** that state
  the specific purpose; plain-language **breach notification**; **verifiable consent before
  processing a child's data** (limited exemptions, e.g. healthcare); rights to access, correct,
  update, erase and nominate; requests answered within **90 days**; fiduciaries must publish a
  contact (designated officer or DPO).
- SECONDARY (law-firm and news summaries, exact dates not read in the Gazette): Rules 1, 2 and
  17-21 effective on notification; consent-manager rule after 12 months (about Nov 2026); the
  remaining substantive rules after 18 months, about **2027-05-13**.
- Design response: specific, separately recorded consents; withdrawal and deletion in the app;
  collect only what is used; 18+ only (so no child-consent flow); security safeguards.
- **Not legal advice.** Open point: someone at the college or YRC must be the data fiduciary and
  published contact before any real data is held (NEEDS_HUMAN_REVIEW.md).

## 5. Red Cross emblem

- PRIMARY (Geneva Conventions Act 1960, sections 12-13, read on AdvocateKhoj bare acts, 2026-12-06):
  no one may use, without Central Government approval, (a) a red cross with equal arms on a white
  ground or the words "Red Cross" or "Geneva Cross"; (d) a white or silver cross on red;
  (e) **any design or wording so nearly resembling these that it could be mistaken for them.**
  Section 13: fine up to Rs 500 (as printed; the text may be old) and forfeiture of goods.
- PRIMARY (Indian Red Cross notices page, undated): states the Society is the only recognised
  national society and that the emblem may not be used without authorisation, including look-alikes.
- Design response (DESIGN.md): no cross or plus glyph in any colour, no white cross on red, the
  words "Red Cross" never in the product UI. A descriptive credit to "SSN YRC" in the submission is
  for YRC to confirm.
- Not legal advice.

## 6. Still open after this research

1. Primary NBTC text for interval, haemoglobin, weight, deferrals (site unreachable).
2. Shelf life of red cells and platelets, and the 8-10 minute donation time (no source read).
3. CPU cost of WebCrypto on the free plan (wrangler version, SPA/`run_worker_first` precedence and D1 limits are now read, see 7).
4. iOS push delivery (with a kind-code payload, and without any payload).

## 7. D1 and Workers free-plan limits that shaped the Phase 3 code (read 2026-12-06)

Sources: https://developers.cloudflare.com/d1/platform/limits/ and https://developers.cloudflare.com/workers/platform/limits/ (read 2026-12-06).

- 100 bound parameters per SQL statement.
- 50 queries per Worker invocation on the Free plan. A `db.batch()` counts as one query.
- 100 KB maximum SQL statement length; 30 s maximum query duration.
- 50 subrequests per invocation on Free.
- Design response: `INSERT ... SELECT ... WHERE id IN (...)` with at most 80 ids (A-28), 20-row import batches, and a test shim that throws on more than 100 bound values or more than 50 queries in one API call (`tests/helpers/d1.ts`, `tests/helpers/worker.ts`).
- Limits can change; re-read before the final deploy.
