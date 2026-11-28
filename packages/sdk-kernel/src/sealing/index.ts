import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';

/**
 * Sealing a person's data at rest: AES-256-GCM under a key the caller holds — one per space on Plitzi, so destroying a
 * space's key makes everything it sealed unreadable wherever it was copied, backups included — and a blind index to
 * find a sealed value (an account by its address) without reading any.
 *
 * Where the keys live is the deployment's; how a value is sealed is the same for all of them.
 */

/** `p1:<iv>:<tag>:<ciphertext>`, base64url. Versioned, so another algorithm can be read beside this one. */
const PREFIX = 'p1';
const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_BYTES = 32;

/** A new key to seal with: 32 random bytes. */
export const createSealingKey = (): Buffer => randomBytes(KEY_BYTES);

const checked = (key: Buffer): Buffer => {
  if (key.length !== KEY_BYTES) {
    throw new Error(`A sealing key is ${String(KEY_BYTES)} bytes; this one is ${String(key.length)}`);
  }

  return key;
};

export const isSealed = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith(`${PREFIX}:`) && value.split(':').length === 4;

export const seal = (key: Buffer, value: string): string => {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, checked(key), iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);

  return [
    PREFIX,
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    ciphertext.toString('base64url')
  ].join(':');
};

/** Opens what `seal` sealed under the same key. A value tampered with, or sealed under another key, throws. */
export const unseal = (key: Buffer, sealed: string): string => {
  if (!isSealed(sealed)) {
    throw new Error('Not a sealed value');
  }

  const [, iv, tag, data] = sealed.split(':');
  const decipher = createDecipheriv(ALGORITHM, checked(key), Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));

  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
};

/**
 * What a sealed value is looked up by: an HMAC of the value — normalised by the caller, an address lower-cased —
 * under a key derived from the sealing key for nothing else. The same value under the same key always gives the same
 * index, so a column of them can be unique and searched; nothing about the value can be read back from it.
 */
export const blindIndex = (key: Buffer, value: string): string => {
  const indexKey = Buffer.from(hkdfSync('sha256', checked(key), Buffer.alloc(0), 'plitzi blind index', KEY_BYTES));

  return createHmac('sha256', indexKey).update(value, 'utf8').digest('hex');
};

/**
 * How a store keeps a person's identifying data (an address, a username): `index` is what it finds a value by — unique,
 * searchable, saying nothing — `seal` and `open` what it keeps of it. Normalised before indexing (trimmed, lower-cased),
 * so `Ana@Example.com` and `ana@example.com` are one address, as a store's case-insensitive column made them.
 */
export type PersonalSealing = {
  seal: (value: string) => string;
  open: (sealed: string) => string;
  index: (value: string) => string;
};

/** The sealing a store keeps a person's data with, under `key` (`createSealingKey`). */
export const personalSealing = (key: Buffer): PersonalSealing => ({
  seal: value => seal(key, value),
  open: sealed => unseal(key, sealed),
  index: value => blindIndex(key, value.trim().toLowerCase())
});
