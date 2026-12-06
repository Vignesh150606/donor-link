# Deploying the static site and demo (free, no card)

Status: **first deploy done 2026-12-06** with `wrangler@4.171.0` to https://donorlink.<your-subdomain>.workers.dev (D1 `donorlink` created and migrated; `LIVE_MODE` is `off` until Google sign-in is set up, so `/app` and `/admin` show the busy page). Secrets are not set yet. Original note: I did not deploy anything when this was first written. What I did verify (2026-12-06):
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
pnpm dlx wrangler@4.171.0 dev
```

Open the address it prints. Check `/` and `/demo`, and reload `/demo` (it must still load).
Press Ctrl+C to stop.

Sign in (this opens your browser; I never see your password):

```powershell
pnpm dlx wrangler@4.171.0 login
```

Deploy:

```powershell
pnpm dlx wrangler@4.171.0 deploy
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

1. `public/og.png` (1200 x 630) already exists.
2. In `index.html` make `og:image` and `og:url` absolute with your address.
3. `pnpm build`, then deploy again.

## Rollback

`pnpm dlx wrangler@4.171.0 rollback` returns to the previous version. Or redeploy an older git tag.

## Open items for Phase 3

- With a Worker and `run_worker_first = ["/api/*"]`, does `/api/typo` return the Worker's 404 or
  the SPA `index.html`? (DISCREPANCIES D-14.) Cannot be tested until there is a Worker.
- Free-plan limits are in RESEARCH.md (read 2026-12-06). Re-read them before relying on them.

## Phase 3: database, secrets and the live app

Not yet run on Cloudflare. Local steps were run (2026-12-06).

```powershell
pnpm build
pnpm dlx wrangler@4.171.0 d1 migrations apply donorlink --local
```

Local run with fake values: copy `.dev.vars.example` to `.dev.vars`, then `pnpm dlx wrangler@4.171.0 dev`. Real Google sign-in needs your own OAuth client ID (Google Cloud console, "Web application", add `http://localhost:8787` and your deployed address as authorised JavaScript origins).

On Cloudflare:

```powershell
pnpm dlx wrangler@4.171.0 d1 create donorlink
```

Put the printed `database_id` into `wrangler.jsonc`, then:

```powershell
pnpm dlx wrangler@4.171.0 d1 migrations apply donorlink --remote
pnpm dlx wrangler@4.171.0 secret put GOOGLE_CLIENT_ID
pnpm dlx wrangler@4.171.0 secret put ALLOWED_EMAIL_DOMAINS
pnpm dlx wrangler@4.171.0 secret put ADMIN_EMAILS
pnpm dlx wrangler@4.171.0 deploy
```

Each `secret put` asks you to type the value. Never commit them.

## Web Push (Phase 4)

Push needs one key pair (VAPID). The public half is shown to the browser; the private half signs each push and never leaves Cloudflare.

Local (writes `.dev.vars`, which git ignores):

```powershell
pnpm vapid
```

Production: make a separate pair and store both as secrets. The pair made for the first deploy on 2026-12-06 was generated in memory and sent straight to Cloudflare; it was never written to a file. To replace it, generate a new pair, put both values with `secret put`, and note that every phone must turn alerts on again (the old subscriptions were made for the old public key).

```powershell
pnpm dlx wrangler@4.171.0 secret put VAPID_PUBLIC_KEY
pnpm dlx wrangler@4.171.0 secret put VAPID_PRIVATE_KEY
```

Without both secrets nothing breaks: the page says alerts are not set up and requests go to the inbox only.
Then follow `docs/DEVICE_TEST.md` on a real Android phone and iPhone before claiming anything about push.

## Go live: the steps that switch the student app on

Everything below the sign-in is built and tested. Three values and one switch are missing.

1. **Google OAuth client ID** (only you can make it; free, no card). Google Cloud console, create a project, then APIs and Services, Credentials, Create credentials, OAuth client ID, type "Web application". Under Authorised JavaScript origins add your deployed address (the `https://donorlink.<your-subdomain>.workers.dev` that `wrangler deploy` prints) and, if you want to test locally, `http://localhost:8787`. No redirect URI is needed. If asked to configure the consent screen, choose "Internal" if your college uses Google Workspace, otherwise "External" and add your own account as a test user.
2. **Secrets** (type each value when asked; they are never committed):

```powershell
pnpm dlx wrangler@4.171.0 secret put GOOGLE_CLIENT_ID
pnpm dlx wrangler@4.171.0 secret put ALLOWED_EMAIL_DOMAINS
pnpm dlx wrangler@4.171.0 secret put ADMIN_EMAILS
```

   `ALLOWED_EMAIL_DOMAINS` is `*` to allow any Google account (the live setting, see DISCREPANCIES D-41), or a comma-separated list of email domains to restrict sign-in. `ADMIN_EMAILS` is the coordinator's Google account email; it gets the Coordinator page, and anyone else on the list too. Removing an email removes access on the next click.
3. **Switch on:** in `wrangler.jsonc` change `LIVE_MODE` to `"on"`, and in `src/config/routes.ts` change `register` from `'#how'` to `'/app'` (A-29), then `pnpm build` and `pnpm dlx wrangler@4.171.0 deploy`.
4. **Check:** open `/app` on a laptop and a phone, sign in with a Google account, register with a fictional number. Open `/admin` as the coordinator and look at the donor list. Then follow `docs/DEVICE_TEST.md`.

There are no users until students register: the coordinator page will show zero donors, and "New request" will say nobody can be asked. That is correct. Use the demo (`/demo`) to show a full story with fictional people.

### Status of "Go live" (2026-12-06)

Done: a separate Google Cloud project "DonorLink" with an External consent screen and a Web client (origins: the deployed address and `http://localhost:8787`); Worker secrets `GOOGLE_CLIENT_ID`, `ALLOWED_EMAIL_DOMAINS` (`*`, any Google account) and `ADMIN_EMAILS` (the owner's account) are set; `LIVE_MODE` is on and the Register buttons point at `/app`.

**Google app status (2026-12-06): published ("In production").** The Branding page has the live homepage and its `/privacy` page, the app is External and unverified, and it uses only basic sign-in scopes (no logo, so no verification is forced). Any Google account can try to sign in. Nobody has completed a sign-in end to end yet. The console still shows a 100-user lifetime cap for unverified apps; Google describes it for sensitive or restricted scopes, which this app does not request, but the 101st user has not been tested (DISCREPANCIES D-42). To go back to a closed list, use "Back to testing" on the Audience page and add test users.

