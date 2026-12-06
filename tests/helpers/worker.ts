// Test harness: the real Worker handler, a real SQL database (node:sqlite) and a locally signed Google token.
import { handleApi } from '../../src/worker/api';
import type { Jwk } from '../../src/worker/auth';
import type { Env } from '../../src/worker/env';
import type { NotificationSender } from '../../src/worker/push';
import { MAX_QUERIES_PER_CALL, testDb, type QueryCounter } from './d1';

const enc = new TextEncoder();
const b64url = (b: Uint8Array | string): string => {
  const bytes = typeof b === 'string' ? enc.encode(b) : b;
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const CLIENT_ID = 'test-client.apps.example';
export const DOMAIN = 'college.example';
export const ADMIN = 'coord@college.example';

const keys = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const publicJwk = (await crypto.subtle.exportKey('jwk', keys.publicKey)) as unknown as Jwk;
const jwks = async (): Promise<Jwk[]> => [{ ...publicJwk, kid: 'k1' }];

export async function signToken(claims: Record<string, unknown>, opts: { tamper?: boolean } = {}): Promise<string> {
  const head = b64url(JSON.stringify({ alg: 'RS256', kid: 'k1', typ: 'JWT' }));
  const body = b64url(JSON.stringify(claims));
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, enc.encode(`${head}.${body}`)));
  if (opts.tamper) sig[0] = sig[0]! ^ 0xff;
  return `${head}.${body}.${b64url(sig)}`;
}

export interface Harness {
  env: Env;
  clock: { now: Date };
  call: (method: string, path: string, o?: { cookie?: string; body?: unknown; headers?: Record<string, string> }) => Promise<Response>;
  // Tests read many fields off the parsed body, so it is deliberately untyped.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json: (method: string, path: string, o?: { cookie?: string; body?: unknown }) => Promise<{ status: number; data: any }>;
  login: (email: string, opts?: { name?: string; claims?: Record<string, unknown> }) => Promise<string>;
  /** Signs in and returns the cookie header for the donor, after registering them. */
  donor: (email: string, over?: Record<string, unknown>) => Promise<{ cookie: string; id: number }>;
}

// 13 Dec 2026, 11:30 IST: outside quiet hours.
export const NOON = new Date(Date.UTC(2026, 11, 13, 6, 0, 0));

export function harness(opts: { sender?: NotificationSender | null; env?: Partial<Env> } = {}): Harness {
  const counter: QueryCounter = { queries: 0 };
  const env: Env = { DB: testDb(counter), GOOGLE_CLIENT_ID: CLIENT_ID, ALLOWED_EMAIL_DOMAINS: DOMAIN, ADMIN_EMAILS: ADMIN, LIVE_MODE: 'on', ...opts.env };
  const clock = { now: new Date(NOON) };
  const deps = { now: () => clock.now, jwks, log: () => {}, ...(opts.sender !== undefined ? { sender: opts.sender } : {}) };
  let phone = 9000000000;

  const call: Harness['call'] = async (method, path, o = {}) => {
    const headers = new Headers({ 'X-DonorLink': '1', ...(o.headers ?? {}) });
    if (o.cookie) headers.set('Cookie', o.cookie);
    if (o.body !== undefined) headers.set('Content-Type', 'application/json');
    counter.queries = 0;
    const res = await handleApi(new Request(`https://app.test${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) }), env, deps);
    // The free plan allows 50 D1 queries per Worker call. Fail the test if any route goes over.
    if (counter.queries > MAX_QUERIES_PER_CALL) throw new Error(`${method} ${path} used ${counter.queries} D1 queries (limit ${MAX_QUERIES_PER_CALL})`);
    return res;
  };
  const jsonCall: Harness['json'] = async (method, path, o) => {
    const res = await call(method, path, o);
    return { status: res.status, data: await res.json().catch(() => null) };
  };

  const login: Harness['login'] = async (email, opts = {}) => {
    const nonceRes = await call('GET', '/api/auth/nonce');
    const nonce = ((await nonceRes.json()) as { nonce: string }).nonce;
    const iat = Math.floor(clock.now.getTime() / 1000);
    const token = await signToken({
      iss: 'https://accounts.google.com', aud: CLIENT_ID, sub: `sub-${email}`, email, email_verified: true, hd: email.split('@')[1],
      name: opts.name ?? email.split('@')[0], nonce, iat, exp: iat + 3600, ...opts.claims,
    });
    const res = await call('POST', '/api/auth/google', { body: { credential: token }, cookie: `__Host-dl_nonce=${nonce}` });
    if (res.status !== 200) throw new Error(`login failed: ${res.status} ${await res.text()}`);
    const set = res.headers.getSetCookie().find((c) => c.startsWith('__Host-dl_session='))!;
    return set.split(';')[0]!;
  };

  const donor: Harness['donor'] = async (email, over = {}) => {
    const cookie = await login(email);
    phone += 1;
    const res = await jsonCall('POST', '/api/donor', {
      cookie,
      body: {
        name: email.split('@')[0], phone: String(phone), bloodGroup: 'B+', sex: 'male', area: 'Hostel A', department: 'CSE', year: 2,
        lastDonationOn: '', declarations: { over18: true, weight: true, doctorDecides: true }, consents: { store: true, contact: true, notify: true },
        ...over,
      },
    });
    if (res.status !== 201 && res.status !== 200) throw new Error(`register failed: ${JSON.stringify(res.data)}`);
    const row = await env.DB.prepare('SELECT d.id FROM donors d JOIN users u ON u.id = d.user_id WHERE u.email = ?').bind(email).first<{ id: number }>();
    return { cookie, id: row!.id };
  };

  return { env, clock, call, json: jsonCall, login, donor };
}
