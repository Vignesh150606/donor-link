// Makes a VAPID key pair for Web Push. Run: pnpm vapid
// Writes VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY into .dev.vars (git-ignored) and prints the public key.
// For the deployed Worker, copy both values with: pnpm dlx wrangler@4.171.0 secret put VAPID_PRIVATE_KEY (and _PUBLIC_KEY).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const b64u = (u8) => Buffer.from(u8).toString('base64url');
const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
const priv = (await crypto.subtle.exportKey('jwk', pair.privateKey)).d;

const file = '.dev.vars';
let text = existsSync(file) ? readFileSync(file, 'utf8') : '';
if (/^VAPID_PRIVATE_KEY=/m.test(text) && !process.argv.includes('--force')) {
  console.log('.dev.vars already has VAPID keys. Run with --force to replace them (every phone must then subscribe again).');
  process.exit(0);
}
text = text.split(/\r?\n/).filter((l) => l && !l.startsWith('VAPID_')).join('\n');
writeFileSync(file, `${text ? text + '\n' : ''}VAPID_PUBLIC_KEY=${pub}\nVAPID_PRIVATE_KEY=${priv}\n`);
console.log(`Wrote .dev.vars. Public key: ${pub}`);
