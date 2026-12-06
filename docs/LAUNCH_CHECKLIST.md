# Launch checklist

Tick these before telling real students to register. Anything marked **owner** needs a person, not
code. "Done" means checked on 2026-12-06 unless the line says otherwise.

## Site and hosting

- [x] Site and app are on the free Cloudflare Worker `donorlink` (static pages, `/api/*` goes to the Worker).
- [x] D1 database created and migrations applied.
- [ ] **owner** Connect the GitHub repo to Cloudflare builds (build `pnpm build`, deploy `npx wrangler@4.171.0 deploy`).
- [ ] **owner** Decide whether to buy a custom domain. Not needed for the challenge.

## Sign-in

- [x] Google sign-in client created in the project `donorlink-516909`, Web client ID set in the Worker.
- [x] `ALLOWED_EMAIL_DOMAINS` is `*` (any verified Google account).
- [ ] **owner** Sign in once at `/app` and once at `/admin` with the coordinator account. This has not
      been done end to end by anyone yet (D-28, D-42).
- [x] Google Cloud, Audience: app is **In production** (published 2026-12-06; External, unverified).
- [x] Google Cloud, Branding: homepage and privacy policy set to the live site and its `/privacy` page.

## Push

- [ ] **owner** Run `docs/DEVICE_TEST.md` on one Android phone and one iPhone. Until then, say
      "push works on Android Chrome; iPhone untested" at most, and only if the Android test passed.
- [ ] Measure push CPU on the free plan with a real send (D-36).

## Rules that must hold on day one

- [x] Cooling-down, unavailable, blocked, no-consent and unconfirmed donors are never contacted (tests).
- [x] Push payloads carry a kind code only (tests).
- [x] Service worker does not cache `/api/*` (test, and checked in real Chrome on the deployed site).
- [x] Public site and demo use fictional data only.
- [ ] **owner** A doctor or blood bank officer reads the medical wording (NEEDS_HUMAN_REVIEW.md).
- [ ] **owner** Name a privacy contact and put it on `/privacy` (it currently says "ask a coordinator").
- [ ] **owner** Get the college's or YRC's OK to run a donor list.

## Before the deadline (24 Dec 2026, 4:00 PM IST)

- [ ] **owner** Re-run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`.
- [ ] **owner** Open the live site on a real phone and a laptop and go through `docs/SUBMISSION.md`.
- [ ] **owner** Record the reel with `docs/REEL_SCRIPT.md`.
- [ ] **owner** Submit. Nothing in this repo submits for you.
