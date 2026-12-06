# Deploying the static site and demo (free, no card)

Status: **written, not yet run.** I did not deploy anything. What I did verify (2026-12-06):
`pnpm build` works, and `wrangler dev` serves `dist/` with `/` and `/demo` returning the app
(HTTP 200) and unknown paths falling back to `index.html`. The deploy step itself, the
account sign-up and the "no card needed" claim for the free Workers plan are **UNVERIFIED**
until you do it: read Cloudflare's current pricing page first.

This ships Phase 1 + 2: the awareness site (`/`) and the practice demo (`/demo`). No backend.
Phase 3 adds the Worker and database.

## What you need

- A free Cloudflare account (you create it; I will not).
- Node 20.19 or newer and pnpm (see README).

## Steps (Windows PowerShell)

```powershell
pnpm install
pnpm test
pnpm build
```

Preview the exact files that will be uploaded:

```powershell
pnpm dlx wrangler@latest dev
```

Open the address it prints. Check `/` and `/demo`, and reload `/demo` (it must still load).
Press Ctrl+C to stop.

Sign in (this opens your browser; I never see your password):

```powershell
pnpm dlx wrangler@latest login
```

Deploy:

```powershell
pnpm dlx wrangler@latest deploy
```

It prints a `https://donorlink.<your-subdomain>.workers.dev` address. That is the public URL.
Wrangler may ask you to pick a `workers.dev` subdomain on first use: that name becomes part of
every URL, so choose one you are happy to show the judges (not your name or email).

## What the config does (`wrangler.jsonc`)

- `assets.directory = ./dist`: the built site.
- `not_found_handling = single-page-application`: a request for `/demo` that has no file
  serves `index.html`, and `src/main.tsx` picks the demo from the path. Verified locally.
- There is no `main` (Worker script) yet, so no code runs and static requests are not metered
  against the Worker request quota. In Phase 3 we add `main` and
  `run_worker_first = ["/api/*"]` so only API calls reach the Worker.

## After deploying: set the share image URL

WhatsApp previews need an absolute image URL. Once you know the address:

1. Create a 1200 x 630 PNG and save it as `public/og.png` (no cross or plus shapes; see DESIGN.md).
2. In `index.html` make `og:image` and `og:url` absolute with your address.
3. `pnpm build`, then deploy again.

## Rollback

`pnpm dlx wrangler@latest rollback` returns to the previous version. Or redeploy an older git tag.

## Open items for Phase 3

- With a Worker and `run_worker_first = ["/api/*"]`, does `/api/typo` return the Worker's 404 or
  the SPA `index.html`? (DISCREPANCIES D-14.) Cannot be tested until there is a Worker.
- Free-plan limits are in RESEARCH.md (read 2026-12-06). Re-read them before relying on them.
