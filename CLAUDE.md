# DonorLink: project rules for Claude Code

> **Scope note.** `D:\Downloads\CLAUDE.md` (the "Quest1 Campus Placement 2027" file) belongs to a
> different project. It does **not** apply to DonorLink. Ignore it here. Do not create
> `prompts.txt`, `APPROACH.md` or anything else it asks for.

## What this is

DonorLink is a campus blood-donor network: an awareness website, a donor registry and an
emergency-request system, shipped as an installable PWA. Tagline: "Ready when someone needs blood."
Entry for the SSN Youth Red Cross Monthly Theme-Based Challenge, December 2026
(International Volunteers Day), category "Attractive Website, developed by students".
**Deadline: 24 Dec 2026, 4:00 PM IST.** It must be original student work, so the owner has to be
able to explain every rule and decision. Keep `docs/HOW_IT_WORKS.md` current every phase.

Campus-level prototype. Free tiers only, no card. Design the seams for scale, build only the
simple version. Do not over-engineer.

## Working mode

1. Work in **phases** with an **approval gate** after each. Do not start a phase until the owner
   replies "approve phase N" (or "continue through phase N").
2. After each phase stop and send a SHORT report: what was done, how to verify (PowerShell
   commands, what to click), test results, deviations and why, open risks, "Approve Phase N+1?".
3. Inside a phase work autonomously. Ask only if truly blocked. For ambiguity pick the simplest
   reasonable option, log it in `docs/ASSUMPTIONS.md`, flag it in the report.
4. Be honest, not agreeable. Flaws, risks and better approaches go in `docs/DISCREPANCIES.md`
   with evidence.
5. Commit at the end of each phase and tag it `phase-N`. **Commit locally only. Never push, deploy,
   send or submit anything without an explicit instruction from the owner.**
6. Windows + PowerShell 5.1 + VS Code + pnpm. Every documented command must work in PowerShell
   (no `&&`; use `;` or separate lines).
7. Cite web sources with URL and date. Anything not read this session is marked UNVERIFIED.
8. Use the `frontend-design` skill for UI work.
9. If the owner gives the path to their earlier project "Get it", reuse its patterns (auth,
   sessions, adapter interface, service worker, test setup), never its domain code.

## Hard rules (never break)

- **No Red Cross emblem or look-alike.** No red cross, no plus/cross glyph in any colour (use the
  word "Add", not a plus icon), no white cross on red. Mark = drop plus link loops. See DESIGN.md.
- **No medical decisions** beyond the donation interval. "The blood bank doctor decides."
- **Cooling-down, unavailable, blocked, deleted, no-consent and unconfirmed-import donors are never
  contacted.** Enforced on the server. No admin override.
- **Push payloads are content-free.** At most a kind code (`request`, `closed`, `thanks`,
  `eligible`). Never put blood group, place, names or patient details in a push, an Open Graph tag,
  a URL or a log line.
- **No patient identity anywhere.** No real photos of patients or donors. No needles or gore.
- **Never show an unsourced number.** Awareness facts live in `src/content/awareness.ts` with a
  source; the build fails if one is missing or unverified.
- **Never present demo data as real.** Public submission uses fictional data only.
- **Never commit secrets.** `.dev.vars`, `.env`, VAPID private key, Google client secret stay out
  of git. Only `.example` files are committed. No personal email address or real domain in
  committed files; use placeholders.
- **Service worker caches static files only, never `/api/*`** (tested).
- **Name, tagline, colours live only in `src/config/brand.ts`.**
- No payments, SMS, email, GPS, chat, medical records, microservices, heavy state libraries.
- No TODO stubs in shipped features: if cut, remove the UI.

## Code conventions (set in Phase 1)

- TypeScript strict. One package (no monorepo). pnpm.
- `src/domain/` is pure (no I/O, no `Date.now()`; "today" is passed in). Shared by demo, live, tests.
- Storage behind repository interfaces; notifications behind a `NotificationSender` interface.
- Dates: UTC instants for events, IST date-only strings (`YYYY-MM-DD`) for donation and eligibility
  dates. Display `Asia/Kolkata`.
- Tests are written with each module, with explicit expected values (not smoke tests).
- Before a phase report: lint, type-check, test, build all pass.

## Commands (filled in as phases land)

```powershell
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # vitest
pnpm test:e2e     # playwright (installed Chrome)
pnpm lint
pnpm typecheck
pnpm build        # tsc --noEmit, then vite build
```

Note: pnpm's PowerShell shim prints a harmless `NativeCommandError` banner on stderr for every
script; judge success by the exit code and the tool output below it.

## Doc map

| File | Purpose |
|---|---|
| `docs/DEPLOY.md` | Free Cloudflare deploy steps (not yet run) |
| `docs/PLAN.md` | Architecture, data model, free-tier budget, scale path, phases |
| `docs/RESEARCH.md` | Verified rules and limits, with sources and dates |
| `docs/research/awareness-sources.md` | Every awareness claim, its source, and its status |
| `docs/DESIGN.md` | Type, palette, illustration, motion, layout, emblem rules |
| `docs/DISCREPANCIES.md` | Where the brief and the evidence disagree |
| `docs/QUESTIONS.md` | Open questions, each with a default |
| `docs/ASSUMPTIONS.md` | Choices made without asking |
| `docs/HOW_IT_WORKS.md` | Plain-language explanation of every rule (owner's interview prep) |
| `docs/NEEDS_HUMAN_REVIEW.md` | Items a doctor, the college, YRC or a lawyer must check |
