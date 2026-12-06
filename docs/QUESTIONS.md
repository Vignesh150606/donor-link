# Questions (max 5, each with a default)

If you do not answer, the **default** is used and logged in ASSUMPTIONS.md. None blocks Phase 1
except Q1 and Q5, and those have safe defaults.

## Q1. Which exact "next eligible date" rule?

NBTC gives "3 months (90 days)" and "4 months (120 days)". Calendar months alone can be 89 days
(31 Jan + 3 months = 30 Apr). See RESEARCH.md section 1.3.

- **Default:** eligible on the *later* of (calendar months, clamped) and (90 / 120 days). Women and
  "prefer not to say" use 4 months / 120 days.
- Alternative: calendar months only, as in your brief. One day earlier in some cases.

## Q2. Repository name, and may I push?

Your pasted snippet uses the remote name `donor-link`; the brief says the repo is `donorlink`. I have
only run `git init`, committed and tagged **locally**. I have not added a remote or pushed.

- **Default:** keep everything local until you say "push to <name>". I will not push on my own at
  any phase.

## Q3. Path to your earlier project "Get it"?

You offered to reuse its patterns (auth, sessions, adapter interface, service worker, test setup).
No path was given.

- **Default:** build fresh from the plan. If you give the path before Phase 3, I will read it and
  reuse only patterns, never domain code.

## Q4. Allowed email domain(s) and who are the first admins?

Needed for sign-in (`ALLOWED_EMAIL_DOMAINS`, `ADMIN_EMAILS`). These are secrets-adjacent and must not
be committed.

- **Default:** placeholders (`college.example`, `admin@college.example`) in `.dev.vars.example`. You
  put the real values in `.dev.vars` and Cloudflare secrets. Needed by Phase 3, not before.

## Q5. Hero wording

"Someone needs blood every two seconds" has no primary source for India that I could find
(DISCREPANCIES D-03). A figure I *can* source: India needs about 14.6 million units a year (WHO
India page). 14.6 million / 31,557,600 seconds = one unit about every 2.2 seconds.

- **Default:** "India needs about 14.6 million units of blood a year. That is roughly one every two
  seconds." with a visible footnote showing the arithmetic and noting it is an estimate in units,
  not people. The hero also shows a quiet "units needed since you opened this page" counter.
- Alternative: keep your wording and show it only after we find a source.

## Q6. Claiming an imported donor record (Phase 3)

Anyone with a college account who knows an imported person's phone number can register with it and take over that record (DISCREPANCIES D-31). The claim is written to Activity as `import_confirmed`, and a coordinator can block the donor.

- **Default:** accept for the campus prototype and say so honestly in the interview.
- Alternative: add a "coordinator confirms claim" step before the donor can be contacted.

## Q7. Push "request closed" and "thank you" too? (Phase 4)

A push is contact, and the rule says cooling-down and unavailable donors are never contacted (a thank-you always goes to someone who is cooling down).

- **Default:** no. Only blood requests are pushed; the other messages are in the inbox.
- Alternative: allow them for donors who ticked notifications. That is a stricter reading you would have to explain in the interview.

