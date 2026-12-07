<div align="center">

<img src="public/favicon.svg" alt="DonorLink drop mark" width="72" />

# DonorLink

**Ready when someone needs blood.**

A campus blood-donor network: an awareness website, a donor registry with a waiting-period tracker,
and an emergency-request system for coordinators. Installable on a phone as an app (PWA).

<sub>Entry for the SSN Youth Red Cross Monthly Theme-Based Challenge, December 2026 (International Volunteers Day).</sub>

<br />

<img src="docs/screenshots/home-1280.png" alt="DonorLink home page on a laptop" width="860" />

</div>

> **Prototype.** This is a student project that gives general guidance only. The blood bank's doctor
> decides who can donate. The public site and demo use invented people.

---

## What it does

| | |
|---|---|
| **Learn** | Plain-language blood facts, myths and an FAQ. Every number links to its source, and the build fails if one is missing. |
| **Check** | "Can I donate?" self-check and a next-eligible date. It only applies the donation interval, never a medical decision. |
| **Join** | Sign in with Google, register once, set availability, notifications and consent. Delete your data any time. |
| **Respond** | Coordinators post a blood request, see a ranked list of eligible donors, send it, and track yes / no / donated. |
| **Try** | A practice demo with fictional donors, reached from inside the app. Nothing is saved or sent. |
| **Install** | Add to Home Screen. Offline page, and content-free push alerts for new requests. |

## Screens

<table>
  <tr>
    <td align="center"><b>Home (phone)</b></td>
    <td align="center"><b>Register</b></td>
    <td align="center"><b>Practice demo: donor's phone</b></td>
    <td align="center"><b>Coordinator</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/home-375.png" alt="Home page on a phone" width="200" /></td>
    <td><img src="docs/screenshots/readme-live-register-375.png" alt="Donor registration on a phone" width="200" /></td>
    <td><img src="docs/screenshots/demo-donor-375.png" alt="Demo donor view on a phone" width="200" /></td>
    <td><img src="docs/screenshots/live-admin-375.png" alt="Coordinator view on a phone" width="200" /></td>
  </tr>
</table>

<table>
  <tr>
    <td><img src="docs/screenshots/demo-coordinator-1280.png" alt="Coordinator view of the practice demo on a laptop" width="420" /></td>
    <td><img src="docs/screenshots/live-admin-1280.png" alt="Live coordinator screen on a laptop" width="420" /></td>
  </tr>
</table>

## Safety rules (enforced on the server)

These are not hidden in the screen. They hold even if someone calls the API directly, and no
coordinator can override them.

- Donors who are **cooling down, unavailable, blocked, deleted, without consent, or unconfirmed
  imports are never contacted.**
- **Push messages carry no content**, only a kind code. Blood group, place and names never appear in
  a push, a URL, a page preview or a log line.
- **No patient identity anywhere.** No real photos of patients or donors.
- **No medical decisions** beyond the donation interval: "the blood bank doctor decides."
- **No Red Cross emblem or look-alike.** The mark is a drop and link loops.
- The service worker **never caches `/api/*`** (tested).

## How it is built

```
Browser (React 19 + Vite + Tailwind)          Cloudflare Worker (static assets + /api/*)
  home · /demo · /app · /admin   ───────►      auth (Google ID token, verified with WebCrypto)
  service worker (static files only)           donors · requests · responses · donations
                                               Web Push (RFC 8291 / 8292, WebCrypto only)
                                                        │
                                                        ▼
                                               D1 (SQLite) via repository interfaces
```

- `src/domain/` holds the rules as pure functions (dates, eligibility, compatibility, ranking). The
  site, the demo, the server and the tests all use the same code.
- Dates: UTC instants for events, IST date-only strings for donation and eligibility dates.
- Free tiers only, no card. Design notes and limits: [docs/PLAN.md](docs/PLAN.md),
  [docs/SCALING.md](docs/SCALING.md).

**Stack:** TypeScript (strict), React 19, Vite 8, Tailwind 4, Cloudflare Workers + D1, Vitest, Playwright, axe-core.

## Quality

| Check | Result |
|---|---|
| Unit and Worker/D1 tests (Vitest) | 329 passing |
| Browser tests (Playwright, built files) | 20 passing, including axe accessibility checks at laptop and phone width |
| Lighthouse on the deployed site (performance / accessibility / best practices / SEO) | 96–99 / 100 / 96–100 / 100 |
| Known gaps | No real-phone push test yet, no screen-reader walk-through, medical wording not yet reviewed by a doctor. See [docs/DISCREPANCIES.md](docs/DISCREPANCIES.md). |

## Run it (Windows PowerShell)

You need Node 20.19 or newer (Vite 8 and ESLint 10 require it) and pnpm.

```powershell
pnpm install
pnpm dev
```

Open http://localhost:5173, and http://localhost:5173/demo for the practice demo. Other commands:

```powershell
pnpm test        # unit tests: dates, eligibility, compatibility, ranking, content sources, demo, Worker
pnpm test:e2e    # browser tests (needs Google Chrome; see playwright.config.ts)
                 # to test the built files: pnpm build, then $env:PW_PREVIEW = '1' before pnpm test:e2e
pnpm lint
pnpm typecheck
pnpm build       # type-check then production build into dist/
pnpm preview     # serve dist/ at http://localhost:4173
pnpm vapid       # make Web Push keys into .dev.vars (see docs/DEPLOY.md)
pnpm icons       # redraw the app icons from src/config/brand.ts (needs Google Chrome)
```

The live app needs Google sign-in, a D1 database and secrets. [docs/DEPLOY.md](docs/DEPLOY.md) has
the free Cloudflare steps. Secrets stay out of git; only `.dev.vars.example` is committed.

## Where things are

| Path | What |
|---|---|
| `src/domain` | Pure rules shared by the site, the demo and the server (no I/O) |
| `src/content/awareness.ts` | Every fact on the site with its source (tested) |
| `src/config/brand.ts` | Name, tagline, colours (the only place) |
| `src/web` | The React home page and privacy page |
| `src/worker` | The API (Cloudflare Worker, D1): auth, donors, requests, admin, push |
| `src/live` | Screens for `/app` (donors) and `/admin` (coordinators) |
| `src/demo` | The practice demo (fictional data, no network) |
| `migrations` | Versioned D1 schema |
| `e2e` | Playwright tests |
| `public/sw.js` | Service worker (static files only) |

## Documentation

| Read this | For |
|---|---|
| [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md) | Every rule in plain language |
| [docs/PLAN.md](docs/PLAN.md) | Architecture, data model, free-tier budget |
| [docs/DESIGN.md](docs/DESIGN.md) | Type, palette, motion, emblem rules |
| [docs/SCALING.md](docs/SCALING.md) | What breaks first and what to change |
| [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) | Automated results and manual checks still to do |
| [docs/DEVICE_TEST.md](docs/DEVICE_TEST.md) | Real-phone push test script |
| [docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md) | What must be true before real students register |
| [docs/DISCREPANCIES.md](docs/DISCREPANCIES.md) | Where the brief and the evidence disagree |
| [docs/NEEDS_HUMAN_REVIEW.md](docs/NEEDS_HUMAN_REVIEW.md) | Items a doctor, the college or a lawyer must check |
| [docs/research/awareness-sources.md](docs/research/awareness-sources.md) | Every awareness claim and its source |

## Privacy

The app keeps name, phone, blood group, last donation date and your choices, and nothing about
patients. Details are in the in-app privacy page (`/privacy`).
