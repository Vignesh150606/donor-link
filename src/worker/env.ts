import type { Db } from './db';

/** Bindings and settings from wrangler.jsonc, `.dev.vars` and Cloudflare secrets. Nothing here is committed with real values. */
export interface Env {
  DB: Db;
  GOOGLE_CLIENT_ID: string;
  /** Comma-separated, e.g. "college.example". */
  ALLOWED_EMAIL_DOMAINS: string;
  /** Comma-separated emails. Rechecked on every request, so removing one removes access at once. */
  ADMIN_EMAILS: string;
  /** "on" or "off". The settings table can switch it off without redeploying; this is the fallback. */
  LIVE_MODE?: string;
  /** Web Push (VAPID). Both unset means no push: the inbox still works. Generate with `pnpm vapid`. */
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
}

export const list = (v: string | undefined): string[] =>
  (v ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
