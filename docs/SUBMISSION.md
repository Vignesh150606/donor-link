# Submission notes

Entry: SSN Youth Red Cross Monthly Theme-Based Challenge, December 2026 (International Volunteers
Day), category "Attractive Website, developed by students". **Deadline: 24 Dec 2026, 4:00 PM IST.**
This file is a draft for the owner to edit. Nothing has been submitted.

## One-line pitch

DonorLink is a campus blood-donor network: learn the facts, check if you can donate, join the
registry, and let coordinators reach the right donors fast, without ever contacting someone who
should be resting.

## What to show (in this order)

1. **Home** (`/`): the awareness content. Every number has a source (the build fails otherwise).
2. **"Can I donate?"** self-check: general guidance only, "the blood bank doctor decides".
3. **Open the app** (`/app`): sign in with Google, register as a donor, set availability and
   notification choices.
4. **Practice demo** (`/demo`, linked from inside the app): fictional donors, a fictional request,
   simulated notifications. Safe for anyone to click.
5. **Coordinator view** (`/admin`): post a request, see who is eligible, see responses, record a donation.
6. **Install it**: Add to Home Screen, then show the offline page.

## What makes it different (say these, they are true)

- **Safety rules are enforced on the server**, not hidden in the screen: donors who are cooling
  down, unavailable, blocked, without consent or unconfirmed are never contacted, and no admin can override that.
- **Push messages carry no content.** A lock-screen notification says only that something needs
  attention. Blood group, place and names stay inside the app.
- **No Red Cross emblem or look-alike.** The mark is a drop and link loops.
- **No patient identity anywhere**, no real photos, no unsourced numbers.
- **Free to run**: Cloudflare free tier, no card. Docs show where it would break first (SCALING.md).

## Claims to avoid until proven

| Claim | Why not yet |
|---|---|
| "iPhone notifications work" | Untested (D-39). Run DEVICE_TEST.md first. |
| "Anyone can sign in" | Only true while the Google app is published, and capped at 100 users until verified (D-42). |
| "Medically reviewed" | A doctor has not reviewed it (NEEDS_HUMAN_REVIEW.md). |
| "Used by N students" | There are no real users yet. Say "prototype". |
| "Scales to a city" | It is sized for one campus (SCALING.md). |

## How to explain it in an interview

Read `docs/HOW_IT_WORKS.md`. It explains each rule in plain language: why 3 and 4 month gaps, why
72 hours between contacts, why quiet hours, why the server re-ranks before sending, why push has no
content, and why the service worker never touches `/api/*`.

## Checks to run before submitting

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

Then open the live site on a real phone and a laptop, and work through `docs/LAUNCH_CHECKLIST.md`.
