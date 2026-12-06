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

## Things I would say honestly in the interview

- The medical numbers come from a secondary summary of the NBTC guideline because the NBTC site
  was unreachable; they need a doctor's check.
- The "one unit every two seconds" line is my own arithmetic on WHO India's 14.6 million units,
  and the 14.6 million figure itself is an estimate whose origin is disputed.
- iPhone push is only claimed after a real-device test.
