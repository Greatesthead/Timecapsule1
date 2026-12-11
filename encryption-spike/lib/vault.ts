// Client-side time-lock encryption for the Expo app (NOT yet wired into screens).
// Blob format: [1 byte version][12 byte nonce][AES-256-GCM ciphertext + 16 byte tag]
// The AES key is locked to a drand round with tlock; the server never sees the key.
//
// Install:  npx expo install expo-crypto
//           npm install tlock-js @noble/ciphers buffer
// If the noble import below fails, try '@noble/ciphers/aes' (path depends on version).
import { Buffer } from 'buffer';
import * as Crypto from 'expo-crypto';
import { gcm } from '@noble/ciphers/aes.js';
import * as tl from 'tlock-js';

const VERSION = 1;
let _client: any;
const client = () =>
  (_client ??= ((tl as any).quicknetClient ?? tl.mainnetClient)());

export type Sealed = { blob: Uint8Array; lockedKey: string };

/** Which drand round corresponds to this unlock time. Store it on the capsule. */
export async function roundFor(unlockAt: Date): Promise<number> {
  const info = await client().chain().info();
  return tl.roundAt(unlockAt.getTime(), info);
}

export async function sealBytes(data: Uint8Array, round: number): Promise<Sealed> {
  const key = Crypto.getRandomBytes(32);
  const nonce = Crypto.getRandomBytes(12);
  const ct = gcm(key, nonce).encrypt(data);

  const blob = new Uint8Array(1 + 12 + ct.length);
  blob[0] = VERSION;
  blob.set(nonce, 1);
  blob.set(ct, 13);

  const lockedKey = await tl.timelockEncrypt(
    round,
    Buffer.from(Buffer.from(key).toString('base64')),
    client()
  );
  return { blob, lockedKey };
}

/** Throws until the drand round has been published (i.e. before unlock time). */
export async function openBytes(blob: Uint8Array, lockedKey: string): Promise<Uint8Array> {
  if (blob[0] !== VERSION) throw new Error('Unsupported capsule format');
  const keyB64 = String(await tl.timelockDecrypt(lockedKey, client()));
  const key = new Uint8Array(Buffer.from(keyB64, 'base64'));
  return gcm(key, blob.subarray(1, 13)).decrypt(blob.subarray(13));
}

// Text helpers: ciphertext is stored as base64 in items.text_content.
export async function sealText(text: string, round: number) {
  const { blob, lockedKey } = await sealBytes(new TextEncoder().encode(text), round);
  return { text_content: Buffer.from(blob).toString('base64'), tlock_key: lockedKey };
}

export async function openText(textContent: string, lockedKey: string): Promise<string> {
  const plain = await openBytes(new Uint8Array(Buffer.from(textContent, 'base64')), lockedKey);
  return new TextDecoder().decode(plain);
}
