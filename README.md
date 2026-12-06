# DonorLink

> Ready when someone needs blood.

A campus blood-donor network: an awareness website, a donor registry with an eligibility tracker,
and an emergency-request system for coordinators. Installable as a PWA. Built for the SSN Youth Red
Cross Monthly Theme-Based Challenge, December 2026.

**Status: Phase 2 done** (awareness home page, shared eligibility logic, practice demo at `/demo`, tests).
The live app (Phase 3) and push notifications (Phase 4) are not built yet. Plan: [docs/PLAN.md](docs/PLAN.md).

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
pnpm test:e2e    # browser story on /demo (needs Google Chrome installed; see playwright.config.ts)
                 # to test the built files: pnpm build, then $env:PW_PREVIEW = '1' before pnpm test:e2e
pnpm lint
pnpm typecheck
pnpm build       # type-check then production build into dist/
pnpm preview     # serve dist/ at http://localhost:4173
```

## Where things are

| Path | What |
|---|---|
| `src/domain` | Pure rules shared by the site, the demo and the server (no I/O) |
| `src/content/awareness.ts` | Every fact on the site with its source (tested) |
| `src/config/brand.ts` | Name, tagline, colours (the only place) |
| `src/web` | The React home page |
| `src/demo` | The practice demo (fictional data, no network) |
| `e2e` | Playwright story |
| `docs` | Plan, research, design, assumptions, discrepancies, review list, [DEPLOY.md](docs/DEPLOY.md) |
