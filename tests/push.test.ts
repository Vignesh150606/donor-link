import { describe, expect, it } from 'vitest';
import { b64uDecode, b64uEncode, encryptPayload, isAllowedEndpoint, validKeys, vapidAuthorization, webPushSender } from '../src/worker/push';

// RFC 8291 Appendix A: the published example, with fixed salt and application-server key.
const V = {
  plaintext: 'V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24',
  asPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  uaPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  header: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  ciphertext: '8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ',
};
const ecdhJwk = (pub: string, d: string) => { const p = b64uDecode(pub); return { kty: 'EC', crv: 'P-256', x: b64uEncode(p.slice(1, 33)), y: b64uEncode(p.slice(33, 65)), d }; };
const importEcdh = (pub: string, d: string) => crypto.subtle.importKey('jwk', ecdhJwk(pub, d), { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
const cat = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let a = 0; for (const x of p) { o.set(x, a); a += x.length; } return o; };

/** A second, independent implementation of the receiving side (what the browser does), written from RFC 8188/8291. */
async function decrypt(body: Uint8Array, uaPublic: string, uaPrivate: string, auth: string): Promise<string> {
  const salt = body.slice(0, 16);
  expect([...body.slice(16, 20)]).toEqual([0, 0, 0x10, 0]); // record size 4096
  const idlen = body[20]!;
  const asPublic = body.slice(21, 21 + idlen);
  const record = body.slice(21 + idlen);
  const key = await importEcdh(uaPublic, uaPrivate);
  const asKey = await crypto.subtle.importKey('raw', asPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secret = await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, key, 256);
  const hk = async (ikm: BufferSource, s: BufferSource, info: Uint8Array, bits: number) =>
    new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info: info as BufferSource }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), bits));
  const te = new TextEncoder();
  const ikm = await hk(secret, b64uDecode(auth), cat(te.encode('WebPush: info\0'), b64uDecode(uaPublic), asPublic), 256);
  const cek = await hk(ikm, salt, te.encode('Content-Encoding: aes128gcm\0'), 128);
  const nonce = await hk(ikm, salt, te.encode('Content-Encoding: nonce\0'), 96);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), record));
  expect(plain[plain.length - 1]).toBe(2); // padding delimiter
  return new TextDecoder().decode(plain.slice(0, -1));
}

describe('payload encryption (RFC 8291)', () => {
  it('reproduces the RFC example byte for byte', async () => {
    const asPrivateKey = await crypto.subtle.importKey('jwk', ecdhJwk(V.asPublic, V.asPrivate), { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
    const body = await encryptPayload(b64uDecode(V.plaintext), b64uDecode(V.uaPublic), b64uDecode(V.auth), {
      salt: b64uDecode(V.salt), as: { privateKey: asPrivateKey, publicRaw: b64uDecode(V.asPublic) },
    });
    expect(b64uEncode(body.slice(0, 86))).toBe(V.header);
    expect(b64uEncode(body.slice(86))).toBe(V.ciphertext);
  });

  it('is decryptable by an independent receiver with fresh random keys', async () => {
    const body = await encryptPayload(new TextEncoder().encode('{"k":"request"}'), b64uDecode(V.uaPublic), b64uDecode(V.auth));
    expect(await decrypt(body, V.uaPublic, V.uaPrivate, V.auth)).toBe('{"k":"request"}');
    const again = await encryptPayload(new TextEncoder().encode('{"k":"request"}'), b64uDecode(V.uaPublic), b64uDecode(V.auth));
    expect(b64uEncode(again)).not.toBe(b64uEncode(body)); // new salt and key every message
  });
});

describe('VAPID (RFC 8292)', () => {
  it('signs a token a push service can verify', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const pub = b64uEncode(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
    const now = new Date('2026-12-13T06:00:00Z');
    const auth = await vapidAuthorization('https://fcm.googleapis.com/fcm/send/abc', pub, jwk.d!, 'https://app.test', now);
    const m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(auth)!;
    expect(m[4]).toBe(pub);
    const claims = JSON.parse(new TextDecoder().decode(b64uDecode(m[2]!)));
    expect(claims).toEqual({ aud: 'https://fcm.googleapis.com', exp: Math.floor(now.getTime() / 1000) + 43_200, sub: 'https://app.test' });
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, b64uDecode(m[3]!), new TextEncoder().encode(`${m[1]}.${m[2]}`));
    expect(ok).toBe(true);
    expect(b64uDecode(m[3]!).length).toBe(64);
  });
});

describe('which push addresses are accepted', () => {
  it.each([
    ['https://fcm.googleapis.com/fcm/send/abc', true],
    ['https://updates.push.services.mozilla.com/wpush/v2/abc', true],
    ['https://web.push.apple.com/abc', true],
    ['https://wns2-par02p.notify.windows.com/w/?token=x', true],
    ['http://fcm.googleapis.com/x', false],
    ['https://evil.example/fcm.googleapis.com', false],
    ['https://fcm.googleapis.com.evil.example/x', false],
    ['https://notify.windows.com.evil.example/x', false],
    ['https://user:pw@fcm.googleapis.com/x', false],
    ['https://fcm.googleapis.com:8443/x', false],
    ['https://127.0.0.1/x', false],
    ['https://localhost/x', false],
    ['not a url', false],
    [42, false],
  ])('%s -> %s', (url, expected) => { expect(isAllowedEndpoint(url)).toBe(expected); });

  it('checks the key shapes', () => {
    expect(validKeys(V.uaPublic, V.auth)).toBe(true);
    expect(validKeys('AAAA', V.auth)).toBe(false);
    expect(validKeys(V.uaPublic, 'AAAA')).toBe(false);
    expect(validKeys(undefined, V.auth)).toBe(false);
  });
});

describe('the real sender', () => {
  it('posts an encrypted body that holds only the kind code, with the right headers', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const priv = (await crypto.subtle.exportKey('jwk', pair.privateKey)).d!;
    const pub = b64uEncode(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
    let seen: { url: string; headers: Headers; body: Uint8Array } | null = null;
    const fake = (async (url: string, init: RequestInit) => {
      seen = { url, headers: new Headers(init.headers), body: new Uint8Array(init.body as ArrayBuffer) };
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    const sender = webPushSender({ VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv }, 'https://app.test', new Date('2026-12-13T06:00:00Z'), fake)!;
    const out = await sender.send({ id: 1, donor_id: 1, endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: V.uaPublic, auth: V.auth }, 'request');
    expect(out).toBe('ok');
    expect(seen!.url).toBe('https://fcm.googleapis.com/fcm/send/abc');
    expect(seen!.headers.get('content-encoding')).toBe('aes128gcm');
    expect(seen!.headers.get('urgency')).toBe('high');
    expect(seen!.headers.get('ttl')).toBe('3600');
    expect(seen!.headers.get('authorization')).toMatch(/^vapid t=.+, k=/);
    expect(await decrypt(seen!.body, V.uaPublic, V.uaPrivate, V.auth)).toBe('{"k":"request"}');
  });

  it.each([[201, 'ok'], [202, 'ok'], [404, 'gone'], [410, 'gone'], [429, 'failed'], [500, 'failed']])('maps HTTP %i to %s', async (status, expected) => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const sender = webPushSender({ VAPID_PUBLIC_KEY: b64uEncode(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), VAPID_PRIVATE_KEY: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d! }, 'https://app.test', new Date(), (async () => new Response(null, { status })) as unknown as typeof fetch)!;
    expect(await sender.send({ id: 1, donor_id: 1, endpoint: 'https://fcm.googleapis.com/x', p256dh: V.uaPublic, auth: V.auth }, 'closed')).toBe(expected);
  });

  it('refuses to call an address outside the allow-list, and a network error is a failure, not a crash', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    let called = false;
    const sender = webPushSender({ VAPID_PUBLIC_KEY: b64uEncode(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), VAPID_PRIVATE_KEY: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d! }, 'https://app.test', new Date(), (async () => { called = true; throw new Error('offline'); }) as unknown as typeof fetch)!;
    expect(await sender.send({ id: 1, donor_id: 1, endpoint: 'https://evil.example/x', p256dh: V.uaPublic, auth: V.auth }, 'request')).toBe('gone');
    expect(called).toBe(false);
    expect(await sender.send({ id: 1, donor_id: 1, endpoint: 'https://fcm.googleapis.com/x', p256dh: V.uaPublic, auth: V.auth }, 'request')).toBe('failed');
  });

  it('is off when the keys are missing', () => { expect(webPushSender({}, 'https://app.test', new Date())).toBeNull(); });
});
