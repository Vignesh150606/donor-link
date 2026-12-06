# DonorLink

> Ready when someone needs blood.

A campus blood-donor network: an awareness website, a donor registry with an eligibility tracker,
and an emergency-request system for coordinators. Installable as a PWA. Built for the SSN Youth Red
Cross Monthly Theme-Based Challenge, December 2026.

**Status: Phase 5 built** (awareness home page, live app at `/app` and `/admin`, practice demo at `/demo` reached from inside the app, Web Push, installable PWA, privacy page). Real Google sign-in and push on a real phone are still untested. Plan: [docs/PLAN.md](docs/PLAN.md).

This is a student prototype. It gives general guidance only. The blood bank's doctor decides who
can donate. The public demo will use fictional data.

## Run it (Windows PowerShell)

You need Node 20.19 or newer (Vite 8 and ESLint 10 require it) and pnpm.

```powershell
pnpm install
pnpm dev
```

Open http://localhost:5173, and http://localhost:5173/demo for the practice demo. Other commands:

```powershell
pnpm test        # unit tests: dates, eligibility, compatibility, ranking, content sources, demo
pnpm test:e2e    # browser tests: demo story, live screens (mocked API), PWA (needs Google Chrome; see playwright.config.ts)
                 # to test the built files: pnpm build, then $env:PW_PREVIEW = '1' before pnpm test:e2e
pnpm lint
pnpm typecheck
pnpm build       # type-check then production build into dist/
pnpm preview     # serve dist/ at http://localhost:4173
pnpm vapid       # make Web Push keys into .dev.vars (see docs/DEPLOY.md)
pnpm icons       # redraw the app icons from src/config/brand.ts (needs Google Chrome)
```

## Where things are

| Path | What |
|---|---|
| `src/domain` | Pure rules shared by the site, the demo and the server (no I/O) |
| `src/content/awareness.ts` | Every fact on the site with its source (tested) |
| `src/config/brand.ts` | Name, tagline, colours (the only place) |
| `src/web` | The React home page |
| `src/worker` | The API (Cloudflare Worker, D1): auth, donors, requests, admin |
| `src/live` | Screens for `/app` (donors) and `/admin` (coordinators) |
| `migrations` | Versioned D1 schema |
| `src/demo` | The practice demo (fictional data, no network) |
| `e2e` | Playwright story |
| `docs` | Plan, research, design, assumptions, discrepancies, review list, [DEPLOY.md](docs/DEPLOY.md) |
