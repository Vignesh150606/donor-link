// Web Push with nothing but WebCrypto: RFC 8291 (aes128gcm payload encryption) and RFC 8292 (VAPID).
// A push carries only a kind code. Never a blood group, place, name or number (hard rule).
import { marks, type Ctx } from './ctx';
import { inQuietHours } from './http';
import type { Env } from './env';

export type PushKind = 'request' | 'closed' | 'thanks' | 'eligible';
export type PushOutcome = 'ok' | 'gone' | 'failed';
export interface PushSub { id: number; donor_id: number; endpoint: string; p256dh: string; auth: string }

/** The seam for notifications: tests plug in a recorder, production plugs in Web Push. */
export interface NotificationSender {
  send(sub: PushSub, kind: PushKind): Promise<PushOutcome>;
}

const enc = new TextEncoder();

export const b64uEncode = (b: Uint8Array): string => {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const b64uDecode = (s: string): Uint8Array<ArrayBuffer> => {
  const p = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(p + '='.repeat((4 - (p.length % 4)) % 4));
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
};
const concat = (...parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};

// ------------------------------------------------------------------ which push services we will call

const EXACT_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];
const SUFFIX_HOSTS = ['.notify.windows.com', '.push.apple.com'];

/** The Worker calls whatever address a browser hands us, so only the known push services are allowed (no SSRF). */
export function isAllowedEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > 600) return false;
  let u: URL;
  try { u = new URL(endpoint); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
  return EXACT_HOSTS.includes(u.hostname) || SUFFIX_HOSTS.some((s) => u.hostname.endsWith(s));
}

/** A browser subscription is only stored if its keys have the right shape. */
export function validKeys(p256dh: unknown, auth: unknown): boolean {
  if (typeof p256dh !== 'string' || typeof auth !== 'string') return false;
  try { const k = b64uDecode(p256dh); return k.length === 65 && k[0] === 4 && b64uDecode(auth).length === 16; } catch { return false; }
}

// ------------------------------------------------------------------ RFC 8291 encryption

export interface EncryptOptions {
  /** Fixed values, for the RFC test vector only. Production leaves both out. */
  salt?: Uint8Array;
  as?: { privateKey: CryptoKey; publicRaw: Uint8Array };
}

async function hkdf(ikm: BufferSource, salt: BufferSource, info: BufferSource, bits: number): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bits));
}

/** Returns the full request body: 86-byte header (salt, record size, key id) followed by the encrypted record. */
export async function encryptPayload(plain: Uint8Array, uaPublic: Uint8Array, authSecret: Uint8Array, opts: EncryptOptions = {}): Promise<Uint8Array> {
  const salt = opts.salt ?? crypto.getRandomValues(new Uint8Array(16));
  let privateKey: CryptoKey;
  let asPublic: Uint8Array;
  if (opts.as) {
    privateKey = opts.as.privateKey; asPublic = opts.as.publicRaw;
  } else {
    const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    privateKey = pair.privateKey; asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  }
  const uaKey = await crypto.subtle.importKey('raw', uaPublic as BufferSource, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, privateKey, 256);
  const ikm = await hkdf(shared, authSecret as BufferSource, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 256);
  const cek = await hkdf(ikm, salt as BufferSource, enc.encode('Content-Encoding: aes128gcm\0'), 128);
  const nonce = await hkdf(ikm, salt as BufferSource, enc.encode('Content-Encoding: nonce\0'), 96);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const record = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, concat(plain, Uint8Array.of(2))));
  return concat(salt, Uint8Array.of(0, 0, 0x10, 0), Uint8Array.of(asPublic.length), asPublic, record);
}

// ------------------------------------------------------------------ RFC 8292 VAPID

const vapidKeys = new Map<string, Promise<CryptoKey>>();
function signingKey(publicKey: string, privateKey: string): Promise<CryptoKey> {
  const id = `${publicKey}.${privateKey.slice(0, 6)}`;
  let k = vapidKeys.get(id);
  if (!k) {
    const pub = b64uDecode(publicKey);
    const jwk = { kty: 'EC', crv: 'P-256', x: b64uEncode(pub.slice(1, 33)), y: b64uEncode(pub.slice(33, 65)), d: privateKey };
    k = crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    vapidKeys.set(id, k);
  }
  return k;
}

/** The Authorization header value. The token is valid 12 hours (the limit is 24). */
export async function vapidAuthorization(endpoint: string, publicKey: string, privateKey: string, subject: string, now: Date): Promise<string> {
  const head = b64uEncode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64uEncode(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now.getTime() / 1000) + 12 * 3600, sub: subject })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await signingKey(publicKey, privateKey), enc.encode(`${head}.${claims}`)));
  return `vapid t=${head}.${claims}.${b64uEncode(sig)}, k=${publicKey}`;
}

// ------------------------------------------------------------------ the real sender

export function webPushSender(env: Pick<Env, 'VAPID_PUBLIC_KEY' | 'VAPID_PRIVATE_KEY'>, subject: string, now: Date, doFetch: typeof fetch = fetch): NotificationSender | null {
  const pub = env.VAPID_PUBLIC_KEY; const priv = env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return null;
  return {
    async send(sub, kind) {
      if (!isAllowedEndpoint(sub.endpoint)) return 'gone';
      try {
        const body = await encryptPayload(enc.encode(JSON.stringify({ k: kind })), b64uDecode(sub.p256dh), b64uDecode(sub.auth));
        const res = await doFetch(sub.endpoint, {
          method: 'POST',
          headers: {
            Authorization: await vapidAuthorization(sub.endpoint, pub, priv, subject, now),
            'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
            TTL: kind === 'request' ? '3600' : '86400', Urgency: kind === 'request' ? 'high' : 'normal',
          },
          body: body as BodyInit,
          signal: AbortSignal.timeout(5000),
        });
        if (res.status === 404 || res.status === 410) return 'gone';
        return res.status >= 200 && res.status < 300 ? 'ok' : 'failed';
      } catch {
        return 'failed';
      }
    },
  };
}

// ------------------------------------------------------------------ fan-out used by the admin routes

/** Free plan: 50 subrequests per call. Anyone past this still has the message in their inbox. */
export const PUSH_PER_CALL = 25;

/**
 * Pushes `kind` to the given donors' phones, best effort. The inbox row is written by the caller and is the
 * record of truth, so a failed or skipped push never loses a message. Returns how many donors were reached.
 * Only donors who agreed to notifications and have not muted them are pushed. Today only `request` is pushed,
 * to donors the send rules already allowed (not cooling down, available, consented). "Closed" and "thank you"
 * stay inbox-only: a push is contact, and those donors may be cooling down (DISCREPANCIES D-37).
 * Any other kind is skipped during quiet hours.
 */
export async function pushToDonors(c: Pick<Ctx, 'db' | 'now' | 'today' | 'sender' | 'settings'>, donorIds: number[], kind: PushKind, requestId: number | null): Promise<number> {
  if (!c.sender || donorIds.length === 0) return 0;
  if (kind !== 'request' && inQuietHours(c.now, c.settings.quietStartHour, c.settings.quietEndHour)) return 0;
  const ids = donorIds.slice(0, 80);
  const subs = await c.db.prepare(
    `SELECT p.id, p.donor_id, p.endpoint, p.p256dh, p.auth FROM push_subscriptions p JOIN donors d ON d.id = p.donor_id
     WHERE p.donor_id IN (${marks(ids.length)}) AND d.consent_notify_at IS NOT NULL AND d.state != 'blocked'
       AND (d.notify_muted_until IS NULL OR d.notify_muted_until <= ?) ORDER BY p.donor_id, p.id LIMIT ${PUSH_PER_CALL}`,
  ).bind(...ids, c.today).all<PushSub>();
  if (subs.results.length === 0) return 0;
  const sender = c.sender;
  const outcomes = await Promise.all(subs.results.map((s) => sender.send(s, kind)));
  const at = c.now.toISOString();
  const reached = new Set<number>();
  const failed = new Set<number>();
  const stmts = [];
  subs.results.forEach((s, i) => {
    if (outcomes[i] === 'ok') { reached.add(s.donor_id); stmts.push(c.db.prepare('UPDATE push_subscriptions SET last_ok_at = ? WHERE id = ?').bind(at, s.id)); }
    else { failed.add(s.donor_id); if (outcomes[i] === 'gone') stmts.push(c.db.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(s.id)); }
  });
  if (kind === 'request' && requestId !== null) {
    for (const id of reached) stmts.push(c.db.prepare("UPDATE request_recipients SET channel = 'push', push_result = 'ok' WHERE request_id = ? AND donor_id = ?").bind(requestId, id));
    for (const id of failed) if (!reached.has(id)) stmts.push(c.db.prepare("UPDATE request_recipients SET push_result = 'failed' WHERE request_id = ? AND donor_id = ?").bind(requestId, id));
  }
  if (stmts.length > 0) await c.db.batch(stmts);
  return reached.size;
}
