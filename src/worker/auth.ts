// Google sign-in (ID token check) and our own opaque sessions.
import type { Db } from './db';
import { list, type Env } from './env';

const b64urlToBytes = (s: string): Uint8Array<ArrayBuffer> => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const b64urlToJson = (s: string): Record<string, unknown> => JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));
const bytesToB64url = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export interface Jwk { kid: string; kty: string; alg?: string; n: string; e: string }
export type JwksSource = () => Promise<Jwk[]>;

export const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

/** Fetches Google's public keys. Cached for the life of the isolate; a new kid forces a refetch. */
let cachedKeys: Jwk[] = [];
let cachedAt = 0;
export const googleJwks: JwksSource = async () => {
  if (cachedKeys.length > 0 && Date.now() - cachedAt < 3_600_000) return cachedKeys;
  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) throw new Error('Could not fetch Google keys');
  cachedKeys = ((await res.json()) as { keys: Jwk[] }).keys;
  cachedAt = Date.now();
  return cachedKeys;
};

export interface GoogleIdentity { sub: string; email: string; name: string }
export class AuthError extends Error {}

/**
 * Checks signature (RS256), issuer, audience, expiry, verified email, allowed domain (both the
 * `hd` claim and the email's domain; the single entry `*` allows any verified Google account) and the nonce. Throws AuthError with a safe message.
 */
export async function verifyGoogleIdToken(
  token: string, opts: { clientId: string; domains: string[]; nonce: string; now: Date; jwks: JwksSource },
): Promise<GoogleIdentity> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new AuthError('Malformed token');
  let header: Record<string, unknown>, payload: Record<string, unknown>;
  try { header = b64urlToJson(parts[0]!); payload = b64urlToJson(parts[1]!); } catch { throw new AuthError('Malformed token'); }
  if (header.alg !== 'RS256') throw new AuthError('Unsupported algorithm');
  const key = (await opts.jwks()).find((k) => k.kid === header.kid);
  if (!key) throw new AuthError('Unknown signing key');
  const cryptoKey = await crypto.subtle.importKey('jwk', { kty: key.kty, n: key.n, e: key.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cryptoKey, b64urlToBytes(parts[2]!), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new AuthError('Bad signature');

  if (payload.iss !== 'https://accounts.google.com' && payload.iss !== 'accounts.google.com') throw new AuthError('Wrong issuer');
  if (payload.aud !== opts.clientId) throw new AuthError('Wrong audience');
  if (typeof payload.exp !== 'number' || payload.exp * 1000 <= opts.now.getTime()) throw new AuthError('Token expired');
  if (typeof payload.iat === 'number' && payload.iat * 1000 > opts.now.getTime() + 300_000) throw new AuthError('Token from the future');
  if (!opts.nonce || payload.nonce !== opts.nonce) throw new AuthError('Wrong nonce');
  if (payload.email_verified !== true) throw new AuthError('Email not verified');
  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
  const domain = email.split('@')[1] ?? '';
  const allowed = opts.domains.map((d) => d.toLowerCase());
  // "*" means any Google account with a verified email (checked above). Otherwise only the listed domains.
  if (!allowed.includes('*')) {
    if (!email || !allowed.includes(domain)) throw new AuthError('Email domain not allowed');
    if (typeof payload.hd !== 'string' || !allowed.includes(payload.hd.toLowerCase())) throw new AuthError('Account domain not allowed');
  } else if (!email) throw new AuthError('Email domain not allowed');
  if (typeof payload.sub !== 'string') throw new AuthError('Malformed token');
  return { sub: payload.sub, email, name: typeof payload.name === 'string' && payload.name ? payload.name : email.split('@')[0]! };
}

// ---------------------------------------------------------------- sessions

export const SESSION_COOKIE = '__Host-dl_session';
export const NONCE_COOKIE = '__Host-dl_nonce';
const SESSION_DAYS = 14;

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const randomToken = (): string => bytesToB64url(crypto.getRandomValues(new Uint8Array(32)));

export function readCookie(req: Request, name: string): string | null {
  for (const part of (req.headers.get('Cookie') ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export const cookie = (name: string, value: string, maxAgeSeconds: number): string =>
  `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;

export interface SessionUser { id: number; email: string; name: string; status: string }

/** Creates a session and returns the raw token (only its hash is stored). Also cleans up old sessions. */
export async function createSession(db: Db, userId: number, now: Date): Promise<string> {
  const token = randomToken();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000).toISOString();
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now.toISOString()),
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256Hex(token), userId, expires),
  ]);
  return token;
}

/** Looks the user up on every request, so blocked or deleted users lose access at once. */
export async function userFromRequest(db: Db, req: Request, now: Date): Promise<SessionUser | null> {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  const row = await db.prepare(
    `SELECT u.id, u.email, u.name, u.status FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  ).bind(await sha256Hex(token), now.toISOString()).first<SessionUser>();
  return row && row.status === 'active' ? row : null;
}

export async function endSession(db: Db, req: Request): Promise<void> {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
}

export const isAdminEmail = (env: Pick<Env, 'ADMIN_EMAILS'>, email: string): boolean => list(env.ADMIN_EMAILS).includes(email.toLowerCase());
