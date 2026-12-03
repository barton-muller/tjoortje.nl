// Client-side encryption for the forum: AES-GCM with a key derived from a shared secret
// (PBKDF2). The secret never leaves the browser, so whoever reads the repo (the couple, the repo
// owner) only sees ciphertext. tools/set_forum_password.py derives the same key to write the
// `forumCheck` value in config.json (a hash of the key, to reject typos before anything is posted).

const SALT = new TextEncoder().encode('tjoortje-plannen-v1');
const ITERATIONS = 250_000;

const toB64 = (b: Uint8Array) => btoa(Array.from(b, (x) => String.fromCharCode(x)).join(''));
const fromB64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function deriveBits(secret: string): Promise<Uint8Array<ArrayBuffer>> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret.trim()), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: SALT, iterations: ITERATIONS }, base, 256);
  return new Uint8Array(bits);
}

export async function checkValue(bits: Uint8Array<ArrayBuffer>): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bits));
  return Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const importKey = (bits: Uint8Array<ArrayBuffer>) => crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);

export interface Sealed {
  v: 1;
  iv: string;
  ct: string;
}

export async function encryptJson(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(value)));
  return { v: 1, iv: toB64(iv), ct: toB64(new Uint8Array(ct)) };
}

// Throws when the data is malformed or was encrypted with another key.
export async function decryptJson(key: CryptoKey, data: unknown): Promise<unknown> {
  const s = data as Partial<Sealed> | null;
  if (!s || s.v !== 1 || typeof s.iv !== 'string' || typeof s.ct !== 'string') throw new Error('Not sealed data');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(s.iv) }, key, fromB64(s.ct));
  return JSON.parse(new TextDecoder().decode(plain));
}
