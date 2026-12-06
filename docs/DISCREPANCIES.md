# Discrepancies, flaws and better approaches

Where the brief and the evidence disagree, or where I think the plan has a hole. Each has evidence,
impact and a recommendation. Written 2026-12-06.

## D-01. "Calendar months with clamping" can be a day too early (High)

**Evidence.** The NBTC summary says "three months (90 days)" and "four months (120 days)". 31 Jan
2027 + 3 calendar months clamps to 30 Apr = 89 days; 1 Feb 2027 + 3 months = 1 May = 89 days
(RESEARCH 1.3).
**Impact.** A man who donated on 31 Jan would be shown as eligible on 30 Apr, a day before NBTC's
90 days. That breaks "cooling-down donors are never contacted".
**Recommendation.** Eligible on the later of calendar months and the day count. Default in QUESTIONS Q1.
Also: the Drugs and Cosmetics Rules text (not read) may say 3 months for everyone, while NBTC says
4 months for women. We follow the stricter.

## D-02. "Verified domain facts" are only secondary-verified (High)

**Evidence.** nbtc.naco.gov.in refused connections; the CDSCO FAQ I could open is about licensing.
Interval, age, haemoglobin and weight match the brief, but only through a secondary slide deck.
**Impact.** The brief calls them verified. They are consistent with it, not confirmed from the
primary document.
**Recommendation.** Treat as `secondary`, show "General guidance" wording, and put them first in
NEEDS_HUMAN_REVIEW.md. If you can open the NBTC "Guidelines for Blood Donor Selection and Blood
Donor Referral" (2017) on another network, a 10-minute check closes this.

## D-03. "Someone needs blood every two seconds" has no India source (High)

**Evidence.** Not on the WHO fact sheet or WHO India page; the one candidate source (US Red Cross)
returned 403 and its claim is about the US. WHO India does say "approximately 14.6 million units
annually", which gives one unit about every 2.16 seconds.
**Impact.** The brief says "never show an unsourced number".
**Recommendation.** Reword in units (QUESTIONS Q5), show the arithmetic, say it is an estimate.
Also note the 14.6 million origin is disputed (Newslaundry 2026-03-02).

## D-04. Other seed facts are unsourced or unsupported (Medium)

"About 1 in 3 people need blood in their lifetime" and "most young Indians have never donated": no
source found, recommend dropping. "Up to three lives": WHO only says "more than one patient", so use
that. Shelf life (35-42 days red cells, about 5 days platelets) and the 8-10 minute donation: not
read from any page; a UK dataset shows red cells at 28-49 days depending on process. See
`awareness-sources.md`.

## D-05. Sources disagree on several numbers (Medium)

Haemoglobin (12.5 both vs WHO 12.0 F / 13.0 M), weight (45 vs 50 kg), tattoo wait (12 vs 6 months),
tooth extraction (6 months vs 24 hours), after delivery (12 vs 9 months). Wording on the site uses
ranges and "the doctor decides"; the table is in `awareness-sources.md` section H.

## D-06. The binding limits are per invocation, not per day (High, design)

**Evidence.** Free plan: 10 ms CPU (also for cron), 50 external subrequests, 50 D1 queries per
invocation. Daily quotas are about 100x what 500 donors need (PLAN section 4).
**Impact.** A naive "send to 40 donors" loop, or a handler with many small queries, fails on the
free plan even though the daily budget is fine.
**Recommendation.** `db.batch()` everywhere, small push chunks (start at 10, ceiling 25), cron capped at
25, browser-driven idempotent send calls. Measure real CPU on the first deploy (WebCrypto cost UNVERIFIED).

## D-07. When the free quota runs out, `/api/*` returns 429 and the kill switch cannot help (Medium)

**Evidence.** Billing page: Worker-routed requests get 429 after the free quota; they do not fall
back to static assets.
**Impact.** A `LIVE_MODE` flag stored in D1 cannot be read when the Worker is not running.
**Recommendation.** Client-side degrade: any 429/5xx/1027 or network error on `/api/*` shows a
"busy" banner linking to `/demo`. Keep the env-var fallback of the flag editable from the
dashboard. Static pages and `/demo` are unaffected by design.

## D-08. Content-free push still has to say which of four things happened (Medium, trade-off)

**Evidence.** The brief names four push texts: "Blood request: tap to view", "Request closed", a
thank-you after "Mark donated", and "You're eligible to donate again". A payload-less push cannot
tell the service worker which to show. My first idea (no payload) quietly dropped three of them.
**Options.** (a) no payload, one neutral line for all four (deviates from the brief); (b) no
payload, service worker fetches the kind from `/api` (a Worker request per push, needs the cookie,
risky on iOS, and the "never cache /api" test must cover service-worker fetches); (c) encrypted
payload holding only a kind code, still content-free, but needs RFC 8291 encryption (PushForge or
about 80 lines of WebCrypto) and may cost CPU under the 10 ms limit.
**Default.** (c), with (a) as the fallback and chunk size a setting (start at 10). Phase 4's
real-device test and a CPU measurement decide. iOS push will not be claimed until you confirm the
test.

## D-09. Emblem law also covers look-alikes and the words "Red Cross" (High)

**Evidence.** Geneva Conventions Act 1960 s.12(a),(d),(e): red cross on white, **white cross on
red**, and any design or wording so close it could be mistaken. Penalty text s.13: fine up to Rs 500
and forfeiture (as printed; may be outdated).
**Impact.** A crimson "+" button or a white-cross-on-red app icon is a risk even without the emblem
itself.
**Recommendation.** DESIGN.md bans any plus/cross glyph in any colour; use words ("Add") instead. The
product UI never uses the words "Red Cross". The credit "SSN YRC" in the submission is for YRC to
approve. Not legal advice.

## D-10. DPDP: dates are secondary, and someone must be the fiduciary (Medium)

**Evidence.** PIB (2025-11-14) confirms 18-month phasing, standalone consent notices, breach
notification, 90-day response to rights requests and a published contact. The rule-by-rule dates
(about 2027-05-13) come from law-firm summaries.
**Impact.** A student project cannot be the accountable "data fiduciary". Real data needs a named
college or YRC owner and a contact.
**Recommendation.** Fictional data in the public submission (as you said). Real data only for named
testers. Add to NEEDS_HUMAN_REVIEW.md.

## D-11. A different project's `CLAUDE.md` sits in the parent folder (Low)

`D:\Downloads\CLAUDE.md` is the Quest1 frame-detection brief. Claude Code loads it in any session
under `D:\Downloads`, so it can leak into this one. DonorLink's own `CLAUDE.md` says to ignore it.
**Recommendation.** Move one of the two folders so they do not share a parent.

## D-12. Repo name mismatch (Low)

Pasted snippet: remote `donor-link`. Brief: repo `donorlink`. Nothing pushed (QUESTIONS Q2).

## D-13. A content test that only checks "has a URL" does not enforce "never show an unsourced number" (Medium)

**Evidence.** Several links in this research could not be opened (NBTC, US Red Cross, npm).
**Recommendation.** The test fails on status, not on link presence: only `primary` and `derived`
render; `secondary` needs a `reviewNote` and a NEEDS_HUMAN_REVIEW entry (PLAN section 7).

## D-14. Static-hosting details I could not confirm (Low)

Minimum Wrangler version for `run_worker_first`, and precedence between SPA fallback and
`run_worker_first` (affects what `/api/typo` returns). **Phase 2 result:** the SPA fallback for `/demo`
and unknown paths works under `wrangler dev` (verified), but with no Worker the precedence question
cannot be tested. Moved to Phase 3, when `/api/*` exists.

## D-15. Prerendering is optional for WhatsApp previews (Low, simplification)

Link previews read the static `index.html` meta tags and the share image. A plain SPA with correct
tags already previews well. Prerender only if cheap (PLAN section 2).

## D-16. A self-reported last-donation date can be wrong in the unsafe direction (Low)

"Use the latest date of either" protects against over-reporting only. A donor who under-reports
recency looks eligible. Mitigations: the declaration, the "unverified" badge, admin verification,
and the doctor's final decision. Accepted risk, stated on the donor card.

## Added in Phase 1

### D-17. The Indian Red Cross page contradicts the sex-specific interval (High)

**Evidence.** IRCS "Donate blood" page (read 2026-12-06): age 18 to 65, haemoglobin at least 12.5,
weight at least 45 kg, "minimum time advised between two donations is 3 months", with no men/women
split. The NBTC 2017 summary says 3 months (men) and 4 months (women).
**Impact.** The women's interval is unconfirmed by any primary Indian page. The app keeps the
longer wait (safer); `check.interval` and `faq.often` stay `secondary`.
**Recommendation.** A doctor confirms (NEEDS_HUMAN_REVIEW). If the real rule is 3 months for all,
the interval setting changes without code changes to the engine.

### D-18. Process and aftercare facts come from UK and Australian blood services (Medium)

India's NBTC and MoHFW sites were unreachable. Donation time (5 to 10 minutes), aftercare, sterile
equipment, shelf life (35 days red cells, 7 days platelets) come from NHS Blood and Transplant and
Australian Red Cross Lifeblood pages that were read. A doctor should confirm they match Indian practice.

### D-19. Items dropped because no source could be read (Medium)

Not on the site: "1 in 3 need blood", "most young Indians have never donated", "up to three lives",
"blood cannot be made in a lab", vegetarians, diabetes, immunity, thalassaemia as a named example,
"you can stop at any time", India-specific shelf life, 350/450 ml volumes. The brief asked for 12
myths; 15 were written on sourceable topics, but five of the brief's topics are missing. Add them
when a primary page is read.

### D-20. Share image needs an absolute URL (Low)

`public/og.png` (1200x630, name, tagline, thread and drop; no cross or plus shape) now exists. WhatsApp
needs an absolute URL on the final domain, so `og:image` and `og:url` in `index.html` must be set
after the first deploy (DEPLOY.md).

### D-21. Register button leads to an explanation, not a form (Low)

There is no app until Phase 3, so "Register" scrolls to the section saying registration is not open
yet. `src/config/routes.ts` is the single place to change it.

### D-22. "Red Cross" in source citations (Medium, owner decision)

The hard rule says the words "Red Cross" never appear in the product UI. Two of the sources read
are the Indian Red Cross Society and Australian Red Cross Lifeblood, and the page prints source names.
**Default applied:** the page shows "IRCS (India)" and "Lifeblood (Australia)" and the URL, and the
words "Red Cross" are absent from the built bundle (checked with grep). Docs may still use the full
names. If you prefer the full names in citations (plain attribution, not an emblem), change the two
`name` strings in `src/content/awareness.ts`.

## Added in Phase 2

### D-23. The demo's notifications are simulated (Medium, honesty)

The "lock screen" in the donor view is a box drawn by the page. No push is sent, and nothing
proves real phones behave that way. Real delivery, the iPhone case and the payload-less fallback
are Phase 4 and stay UNVERIFIED until tested on devices. The demo says "Practice demo" at the top.

### D-24. Demo "places" match only existing areas (Low)

A request's place counts as "same area" only if it exactly matches a donor's area (case-insensitive).
Free text like "City Hospital" simply gives no same-area boost. Fine for a demo; the live app should
use a fixed list of areas.

### D-25. The demo seed depends on the real date (Low)

Seed dates are offsets from today, so the story reads the same every day. Unit tests fix the clock
to 13 Dec 2026 instead of relying on the real date.

## Added in Phase 3

### D-26. D-14 resolved: `/api/*` reaches the Worker (Low)

Under `wrangler dev` with `run_worker_first = ["/api/*"]`: `/api/typo` returned the Worker's JSON (401 when signed out), not `index.html`; `/demo` returned the SPA page. Verified 2026-12-06 on wrangler 4.171.0 (local only, not deployed).

### D-27. The live screens are separate from the demo screens (Medium)

PLAN promised one `DataAdapter` with two implementations. The demo UI is built on its in-memory engine and the live UI (`src/live`) calls the API, so the two do not share screens. Cheaper and simpler, but a UI change must be made twice.

### D-28. Google sign-in is untested end to end (High)

The server-side token check is tested with a locally signed token and fake keys. Nothing has been tried with a real Google client ID, the Google button, or a real account. (Client ID now exists; see D-42.)

### D-29. No push yet; inbox only (Medium; push added in Phase 4, see D-36 to D-40)

Sends create inbox rows (`channel = inbox`). "Thank you" rows could be duplicated if two coordinators record the same donation at the very same instant; the donation itself is unique.

### D-30. Demo has 24 donors, not about 40 (Low)

The brief asked for about 40 in the demo; Phase 2 shipped 24.

### D-31. A signed-in account can claim an imported record if it knows the phone number (Medium)

An imported donor is "awaiting confirmation". When someone signs in and registers with the same phone number, the server links the record to them. Anyone who can sign in and knows an imported person's phone number could claim that record. Mitigation today: the claimant still has to tick every declaration and consent, the claim is written to Activity as `import_confirmed` (tested), and a coordinator can block the donor. A stronger fix (a one-time code, or a coordinator confirming the claim) needs SMS or email, which are out of scope. Decision for the owner: QUESTIONS Q6 (default: accept for the campus prototype).

### D-32. Live screens that the API supports but the UI does not have (Medium)

Not built in Phase 3: a donor "edit my details" screen (the API `POST /api/donor` updates an existing record), a donor mute control (`/api/donor/mute` exists), coordinator editing of a donor, and a per-donor donation or response history. Donors can still use unavailable for 14 days and delete my data. Cut to keep Phase 3 reviewable; each is a small screen on top of an existing endpoint.

### D-33. Donor search is a POST (Low)

`POST /api/admin/donors/search` instead of GET, so blood groups, names and phone fragments never appear in a URL, a log line or browser history (hard rule). Not cacheable, which does not matter here.

### D-34. The live screens are checked against mocked API replies only (Medium)

`e2e/live-screens.spec.ts` renders `/app` and `/admin` with `page.route` mocks to prove no screen crashes on real-shaped data. It does not prove the real Worker and the real screens agree on field names; that is only covered by types and by hand testing after deploy.

### D-35. Palette changed after Phase 3 (Low)

Crimson-led palette replaced by ink blue and marigold to look different from the owner's "Get it" project (DESIGN.md, "Phase 4 palette change"). Screenshots were retaken in Phase 5 (home, demo); live-* shots are from Phase 4. I have not seen "Get it", so the similarity is the owner's word.

## Added in Phase 4

### D-36. Push CPU time on the free plan is unmeasured (Medium)

The free plan allows about 10 ms of CPU per request. Each push does a key generation, a key agreement, three key derivations and an encryption (the signing token is cached per instance). I expect about a millisecond each, so a send of 10 should fit, but I have **not measured it**. Nothing here can be measured until real pushes run on the deployed Worker. If sends fail or are cut off, lower "donors per send" in Settings (the inbox still has every request). The failure shows as `push_result = failed`, never as a lost request.

### D-37. Closed and thank-you messages are inbox-only, not pushed (Low, decision A-30)

The hard rule says cooling-down, unavailable and no-consent donors are never contacted, with no override. A push is contact. A thank-you always goes to someone who has just donated (so cooling down), and a "closed" message could reach a donor who has since marked themselves unavailable. So only `request` is pushed, and only to donors the ranking already allowed. The inbox still shows the other kinds. The service worker still knows the four kinds, so changing this later is two lines in `admin.ts`; QUESTIONS Q7 asks you.

### D-38. "You can donate again" push and the daily job are not built (Medium)

PLAN listed an optional daily cron for `eligible` pushes. The server never stores the next-eligible date (A-25), so a job would have to recompute it for every donor each day. Cut to avoid over-engineering; the demo shows how it would look. The `eligible` kind exists in the service worker and the sender, so adding the job later changes one file.

### D-39. iPhone push is unverified (High for the iPhone claim)

D-09 stays open. iOS delivers web push only to an installed Home Screen app, on iOS 16.4 or later. The app tells iPhone users this. Run DEVICE_TEST.md before saying anything about iPhones in the submission.

### D-41. Any Google account may register when `ALLOWED_EMAIL_DOMAINS` is `*` (Medium)

Owner's request (2026-12-06): not only the college domain. With `*`, any Google account with a verified email can sign in and register, so fake or non-student sign-ups are possible, and D-31 (claiming an imported record by knowing its phone number) now applies to anyone with a Google account. Coordinators stay limited to `ADMIN_EMAILS`. Phone numbers are not verified (no SMS). Mitigations: coordinators see everyone and can block; imported records need the claimant to match the phone. To go back to college-only, set the secret to the college domain; no code change.

### D-42. Google app was in Testing mode; now published, sign-in still untested (Medium)

Until 2026-12-06 the Google app was in Testing mode with no test users, so nobody could sign in. After the Phase 5 deploy it was set to "In production" with the live homepage and `/privacy` as its Branding links (External, unverified, no logo, only basic sign-in scopes). The console still shows a 100-user lifetime cap for unverified apps; Google describes that cap for sensitive or restricted scopes, and sign-in uses neither, but I have not tested what happens at the 101st user. The Google sign-in button renders on the deployed `/app`, but no one has completed a sign-in end to end: the owner must do it once at `/app` and `/admin` (LAUNCH_CHECKLIST.md). Adding a logo or sensitive scopes would trigger verification.

### D-43. Home page no longer links to the demo (Low)

Owner's request (2026-12-06): the home page leads into the app, and the demo is reached from inside the app. A judge who only opens the home page will not see the demo unless they open the app first. The sign-in page has a clear "Try the practice demo" link, and `/demo` still works as a direct address. If the demo is the safe fallback, say its address in the submission.

### D-44. Manual accessibility testing not done (Medium)

axe and Lighthouse pass (docs/ACCESSIBILITY.md), but no screen reader, keyboard-only or zoom walk-through was done. Do not claim "accessible" until it is.

### D-45. Early commits contain the workers.dev subdomain (Low)

Two early commits (before the "no real domain in docs" fix) include the Worker's public address. It is a public URL, not a secret, but it identifies the account name. Git history was not rewritten. The git author email is also public once pushed.

### D-46. Lighthouse local numbers differ from the deployed site (Low)

ACCESSIBILITY.md lists both: local preview (98 to 100 performance) and the deployed site (96 to 99). Quote the deployed figures.

### D-47. Google sign-in popup shows the workers.dev address, not the app name (Low)

The popup says "continue to <account-subdomain>.workers.dev" because the app is unverified and the Worker has no custom domain. The OAuth client is DonorLink's own. Renaming the account subdomain would break the owner's other project, so it was left. A custom domain would fix it.
