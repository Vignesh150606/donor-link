# How DonorLink works (plain language)

Your cheat-sheet for explaining every rule and decision. Updated each phase. Updated each phase (now Phase 2).

## The problem in one paragraph

When someone on campus urgently needs blood, coordinators scroll through WhatsApp groups and
spreadsheets. They do not know who has which blood group, who donated recently and must not be
asked, who is nearby, or who answered. DonorLink keeps one tidy register, works out who is
allowed to be asked, and tracks the answers.

## The four parts

1. **Awareness hub (home page).** Teaches a person with no background. Static: it needs no server,
   works offline, and costs nothing at any traffic level.
2. **Donor registry.** A student registers once with blood group, phone and area. Three separate
   consents: store my details, let coordinators contact me, send me notifications.
3. **Eligibility tracker.** Works out who can be asked now and who is cooling down.
4. **Emergency requests.** Coordinators pick a group, see ranked eligible and compatible donors,
   notify them, and watch the answers arrive.

## Why these rules

- **Cooling-down donors are never contacted.** The only medical rule the app enforces is the
  waiting time between whole-blood donations. It is enforced on the server, so no screen or
  coordinator can bypass it. Everything else is information; "the blood bank doctor decides."
- **The waiting time.** Men wait 3 months and women 4 months (NBTC guideline, as read in a
  secondary summary). We count "3 months" from the donation date but never earlier than 90 days, and
  "4 months" never earlier than 120 days, because short months make calendar months a day shorter.
  Example: donated 31 Jan 2027, man: calendar rule says 30 Apr, day rule says 1 May, so **1 May**.
  If we cannot tell (prefer not to say), we use the longer wait.
- **Who can receive whose blood.** Recipients need donors from a fixed list (O- can give to
  everyone; AB+ can receive from everyone). The table is in code with a test for every pair. The
  blood bank still does final matching.
- **Push notifications carry no details.** The lock screen says only things like "Blood request:
  tap to view". The push itself holds just a code for which of four messages to show (request,
  closed, thanks, eligible again). A lock screen can be seen by anyone, and group or place could
  identify a patient. Details appear after you open the app.
- **Fatigue limits.** At most one request per donor per 72 hours; quiet hours 22:00 to 07:00 IST;
  Critical requests can break these only with an admin's confirmation.
- **Static first.** The home page and the demo are plain files. Only login, donor records and
  requests need a server. If the server fails or runs out of free quota, the awareness site and
  demo keep working and the app shows a "busy" message.
- **Free tier by design.** For 500 donors the daily limits are about 100 times more than needed. The
  limits that matter are per request (10 ms CPU, 50 outgoing calls, 50 database queries), so sends
  go out in small batches (starting at 10) that the coordinator's phone triggers one after another.
- **No Red Cross emblem.** Using the red cross, a look-alike, or the words "Red Cross" without
  government approval is restricted by law, so the mark is a drop with linked loops and there is no
  plus sign anywhere.
- **Privacy.** 18+ only (so no children's data), only coordinators see details, deletion any time.
  Aligned to India's DPDP Act and 2025 Rules; the college or YRC must name the accountable owner
  before any real data is stored.

## Phase 1: the awareness home page

- **Every fact is data.** All text about blood lives in `src/content/awareness.ts`, each item with
  its sources and the date we read them. The page renders the "Source:" lines from that data, so it
  cannot show a fact without its source.
- **The build checks it.** `tests/content.test.ts` fails if an item has no source, no date, a
  status that is not allowed, a "derived" number with no formula, or a `secondary` item missing from
  NEEDS_HUMAN_REVIEW.md. It also fails if a big stat number is not in the sourced text, and if
  anyone writes "up to three lives".
- **What the statuses mean.** `primary`: we read the official page. `derived`: arithmetic on a
  primary number (the "one unit every two seconds", with the formula shown). `secondary`: only a
  summary of the guideline; it shows "a doctor still needs to confirm". `own`: statements about how
  DonorLink works.
- **The calculator** uses the same `nextEligibleDate` function the live app will use. It never
  stores or sends the date. Example: last donation 30 Nov 2026, man: 28 Feb 2027.
- **The thread** is the line down the left. It fills as you scroll and a drop rides its end; with
  "reduce motion" on, it is simply fully drawn.
- **Ranking and compatibility** are written and tested now (`src/domain`): exact group first, then
  compatible; then same area; then fewest recent contacts; then longest since last donation.
  Cooling-down donors come back in a separate "not available" list and can never be picked, even for
  a Critical request.
- **Honest limits.** Waiting periods and the men/women interval are summaries, not the official
  text, and the Indian Red Cross page says 3 months for everyone. They are flagged for a doctor.

## Phase 2: the practice demo (`/demo`)

- **What it is.** The whole request story on fake people: 24 fictional donors, a coordinator view,
  and a "phone" view for any donor. Nothing is stored or sent; reloading starts over.
- **Same rules as the real app will use.** The demo calls `rankDonors` from `src/domain`. When the
  coordinator presses Send, the server-side-style function `sendRequest` ranks again and drops
  anyone who is not in the fresh list. So a cooling-down donor cannot be sent a request even if a
  screen tried to select them.
- **Registration.** "New donor registering" is a form with the three separate choices: keep my
  details (required), let coordinators ask me, and send me notifications. The date is checked: a
  future or impossible date is refused. Without the second choice the donor stays on the list but is
  never asked. A made-up name gets "(fictional)" added so the demo can never look real.
- **What the coordinator sees.** Best match first (exact group, same area, asked least recently,
  longest since last donation), the reason for each position, and a separate greyed list of
  donors in their waiting time. Donors who were asked within 72 hours are left out; a request marked
  Critical and confirmed can ask them again, but never someone in their waiting time.
- **What the donor sees.** First the lock-screen text, which depends only on a kind code
  (`request`, `closed`, `thanks`, `eligible`), then the details inside the app, where they can answer
  Yes, Maybe later or No.
- **Mark donated** records today as a verified donation, so the donor immediately starts cooling
  down, gets a thank-you, and drops out of the next ranking.
- **Skip ahead** moves the demo clock so you can show the "you can donate again" notification.
- **The test.** `pnpm test` covers the demo logic with exact expected lists (ranking order, who is
  skipped, dates). `pnpm test:e2e` drives the whole story in a real browser.
- **Honest limit.** The notifications are drawn by the page, not real pushes (DISCREPANCIES D-23).

## Phase 3: the live app (`/app`, `/admin`, `/api/*`)

- **Sign-in.** Google gives the browser a signed token. The Worker checks the signature, who it is for (our client ID), expiry, a one-time nonce we issued, that the email is verified (and, if coordinators restrict it, on an allowed domain; today any Google account is allowed). Then it makes its own random session key, stores only its hash, and puts the key in a cookie the page's scripts cannot read.
- **Every request is rechecked.** The user row and the admin list are read each time, so blocking a user or removing an admin email works on the very next click.
- **Writes need a custom header** and the same origin, so another website cannot make your browser change data.
- **Who sees what.** A donor can read only their own record and the requests sent to them. Phone numbers are visible to coordinators only. The export has no phone numbers and every cell that starts with `=`, `+`, `-` or `@` gets a quote in front so spreadsheets do not run it.
- **Server-side rules.** When a request is sent, the server ranks again and sends only to people in that fresh list. Cooling-down, unavailable, blocked, no-consent, unconfirmed-import and unknown-group donors are never sent to, whatever the screen says. One donor is asked at most once per 72 hours unless the request is Critical and a coordinator confirms. Quiet hours (22:00 to 07:00 IST) block non-critical sends.
- **Fatigue and size limits.** At most 10 donors per send (setting, ceiling 25), and 30 sends per coordinator per hour.
- **Donations.** A coordinator's record is "verified". The waiting time uses the latest of the verified and self-reported dates, so a wrong older date never makes someone eligible sooner. Camp mode records up to 80 donors for one date at once, and the same donor and date cannot be recorded twice.
- **Import.** CSV rows are checked one by one, with errors per line and duplicate phone detection. Imported people are "awaiting confirmation": they cannot be asked until they sign in and agree.
- **Delete my data** removes the donor, their answers, notifications and donations, and the account. The audit log keeps only a number.
- **Coordinator search is a POST** so blood groups and names never appear in a web address or log.
- **Switch-off.** A coordinator can turn the live app off in Settings. Everyone then sees the busy page with a link to the demo; the awareness site and demo are unaffected.
- **Honest limits.** Google sign-in has not been tried with a real client ID. There is no push yet, only the inbox.

## Phase 4: alerts, install and offline

- **What a push is.** A donor's browser gives us a push address (a long URL on Google's, Mozilla's, Apple's or Microsoft's push service) and two keys. When a coordinator sends a request, our Worker encrypts a tiny message with those keys and posts it to that address. The phone's service worker decrypts it and shows a notification.
- **What is inside the message.** Only a kind word: `request`, `closed`, `thanks` or `eligible`. The words on screen ("Blood request: tap to view") are written in `public/sw.js`, not sent. So a push never carries a blood group, place, name or number, and a stolen push address tells nobody anything.
- **The inbox is the record.** Every request is written to the inbox first. The push is best effort. If it fails, the donor still sees the request when they open the app, and the coordinator's list shows `push_result = failed`.
- **Who gets pushed.** Only donors the server already allowed to be asked, who ticked "Send me notifications", have not muted them, and have a phone registered. Unticking notifications deletes every registered phone at once. A dead address (the push service says 404 or 410) is deleted.
- **Safety on addresses.** The server only stores and calls addresses on the four known push services over https. Otherwise a signed-in user could make our Worker call any website.
- **Only requests are pushed.** "Request closed" and "Thank you" go to the inbox only. A push is contact, and someone who just donated is cooling down, so by the never-contacted rule they get no push. A request follows the existing quiet-hours rule.
- **Limits.** One send is at most 25 donors (the "donors per send" setting), so at most 25 outgoing push calls, inside Cloudflare's free-plan limit of 50.
- **Install and offline.** The app has a manifest (name, colours, icons) so it can be installed. The service worker saves only build-named files (scripts, styles, fonts) and nothing else. It never touches `/api/*`, which a test checks by looking inside the cache. If the network is down, a plain "You are offline" page shows.
- **Honest limits.** Nothing has been received on a real phone yet (DEVICE_TEST.md). iPhone alerts need iOS 16.4 or later and the app added to the Home Screen; that is unverified. The "you can donate again" push (`eligible`) and the daily reminder job are not built.

## Phase 5: front door, privacy and checks

- **Home leads into the app.** The home page has one main button, "Open the app". The practice demo is linked from inside the app (the sign-in page and the app header), not from the home page, so a visitor is not asked to choose between two things.
- **Any Google account.** Sign-in checks that Google vouches for the email address. It no longer checks the college domain (`ALLOWED_EMAIL_DOMAINS` is `*`). Coordinators are still a short list of emails kept in a secret (`ADMIN_EMAILS`), so a stranger cannot become one.
- **Privacy page** (`/privacy`) says in plain words what is kept (name, phone, blood group, last donation date, choices), what is not (patient details, GPS or live location, health records), who sees it, and how to leave. Google needs this address to publish the sign-in app.
- **Accessibility checks.** An automated checker (axe) runs over every screen at laptop and phone width. It found nothing, and a self-test proves it can find problems. Manual checks with a screen reader are not done (docs/ACCESSIBILITY.md).
- **Honest limits.** Nobody has finished a Google sign-in on the deployed app. No message has reached a real phone.

## Things I would say honestly in the interview

- The medical numbers come from a secondary summary of the NBTC guideline because the NBTC site
  was unreachable; they need a doctor's check.
- The "one unit every two seconds" line is my own arithmetic on WHO India's 14.6 million units,
  and the 14.6 million figure itself is an estimate whose origin is disputed.
- iPhone push is only claimed after a real-device test.
