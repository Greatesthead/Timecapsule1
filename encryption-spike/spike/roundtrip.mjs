// Time-lock encryption spike. Proves the core idea BEFORE touching the app.
//   mkdir spike && cd spike && npm init -y && npm i tlock-js
//   node roundtrip.mjs        (needs internet: talks to the public drand network)
//
// Flow: random 1 MB "photo" -> AES-256-GCM with a random key -> key locked to a future
// drand round -> early unlock must FAIL -> wait for the round -> unlock must WORK.
import * as tl from 'tlock-js';
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

const useQuicknet = typeof tl.quicknetClient === 'function';
const client = (useQuicknet ? tl.quicknetClient : tl.mainnetClient)();
const info = await client.chain().info();
const waitSec = Math.max(10, info.period * 2 + 3);
const target = Date.now() + waitSec * 1000;
const round = tl.roundAt(target, info);
console.log(`chain: ${useQuicknet ? 'quicknet' : 'mainnet'}  period=${info.period}s  target round=${round}`);

// 1. Encrypt the "file" locally
const file = randomBytes(1024 * 1024);
const key = randomBytes(32);
const nonce = randomBytes(12);
const c = createCipheriv('aes-256-gcm', key, nonce);
const ct = Buffer.concat([c.update(file), c.final()]);
const blob = Buffer.concat([Buffer.from([1]), nonce, ct, c.getAuthTag()]); // [ver][nonce][ct][tag]

// 2. Lock the key to the future round (key travels as base64 text)
const lockedKey = await tl.timelockEncrypt(round, Buffer.from(key.toString('base64')), client);
console.log(`locked key stored as ${lockedKey.length} chars of text`);

// 3. Early unlock must fail
try {
  await tl.timelockDecrypt(lockedKey, client);
  console.log('FAIL: key was readable before the round!');
  process.exit(1);
} catch (e) {
  console.log('PASS: early unlock refused ->', String(e.message ?? e).slice(0, 80));
}

// 4. Wait, then unlock
console.log(`waiting ${waitSec + info.period + 2}s for the round to publish...`);
await new Promise((r) => setTimeout(r, (waitSec + info.period + 2) * 1000));

const keyBack = Buffer.from(String(await tl.timelockDecrypt(lockedKey, client)), 'base64');
const d = createDecipheriv('aes-256-gcm', keyBack, blob.subarray(1, 13));
d.setAuthTag(blob.subarray(blob.length - 16));
const out = Buffer.concat([d.update(blob.subarray(13, blob.length - 16)), d.final()]);
console.log(out.equals(file) ? 'PASS: file recovered byte-for-byte after unlock' : 'FAIL: mismatch');
