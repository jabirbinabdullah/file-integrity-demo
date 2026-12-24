/**
 * HMAC-SHA-256 and RSA-PSS signatures with the Web Crypto API, for lab P4.
 * Keys are made at run time and never stored. The output can be checked with openssl:
 *
 *   openssl dgst -sha256 -mac HMAC -macopt hexkey:KEY file
 *   openssl dgst -sha256 -sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:32 \
 *     -verify public.pem -signature file.sig file
 */
import { bufToHex } from './hashUtils';

/** Web Crypto has no streaming mode for these operations, so the whole file is held in memory. */
export const MAX_SIGN_BYTES = 200 * 1024 * 1024;

const MIN_RSA_BITS = 2048;
/** Far above any real key, tag or signature; keeps a huge paste from freezing the tab. */
const MAX_TEXT = 16 * 1024;
const RSA = { name: 'RSA-PSS', hash: 'SHA-256' } as const;
const PSS = { name: 'RSA-PSS', saltLength: 32 } as const;
const HMAC = { name: 'HMAC', hash: 'SHA-256' } as const;

/** crypto.subtle exists only on HTTPS and localhost. */
function subtle(): SubtleCrypto {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto needs HTTPS or localhost');
  return globalThis.crypto.subtle;
}

/** Checks the size before reading anything. */
async function readWhole(file: Blob): Promise<Uint8Array<ArrayBuffer>> {
  if (file.size > MAX_SIGN_BYTES) throw new Error('This file is larger than the 200 MB limit');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length !== file.size) throw new Error('The file changed or could not be read completely');
  return bytes;
}

/** Accepts hex with any whitespace, as printed by openssl and other tools. */
export function hexToBytes(text: string): Uint8Array<ArrayBuffer> {
  if (text.length > MAX_TEXT) throw new Error('The value is too long');
  const hex = text.replace(/\s+/g, '');
  if (!hex || hex.length % 2 || /[^0-9a-f]/i.test(hex)) throw new Error('Not a valid hexadecimal value');
  return Uint8Array.from(hex.match(/../g)!, (b) => parseInt(b, 16));
}

/** A random 32-byte HMAC key, as hex. Share it over a secret channel only: whoever holds it can make tags. */
export function generateHmacKey(): string {
  return bufToHex(crypto.getRandomValues(new Uint8Array(32)).buffer);
}

async function hmacKey(keyHex: string): Promise<CryptoKey> {
  return subtle().importKey('raw', hexToBytes(keyHex), HMAC, false, ['sign', 'verify']);
}

export async function computeHmac(file: Blob, keyHex: string): Promise<string> {
  const key = await hmacKey(keyHex);
  return bufToHex(await subtle().sign('HMAC', key, await readWhole(file)));
}

export async function verifyHmac(file: Blob, keyHex: string, tagHex: string): Promise<boolean> {
  const tag = hexToBytes(tagHex);
  // A cut-off paste is "could not check", not "does not match".
  if (tag.length !== 32) throw new Error('An HMAC-SHA-256 tag is 32 bytes (64 hex characters)');
  const key = await hmacKey(keyHex);
  return subtle().verify('HMAC', key, tag, await readWhole(file));
}

/** The private key cannot be exported; it exists only while the page is open. */
export async function generateSigningKeys(): Promise<CryptoKeyPair> {
  return subtle().generateKey({ ...RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, false, [
    'sign',
    'verify',
  ]);
}

export async function signFile(file: Blob, privateKey: CryptoKey): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await subtle().sign(PSS, privateKey, await readWhole(file)));
}

/** false means the signature does not match; problems that prevent checking throw instead. */
export async function verifyFile(file: Blob, publicKey: CryptoKey, signature: Uint8Array<ArrayBuffer>): Promise<boolean> {
  const expected = Math.ceil((publicKey.algorithm as RsaHashedKeyAlgorithm).modulusLength / 8);
  if (signature.length !== expected) throw new Error(`A signature for this key is ${expected} bytes; this one is ${signature.length}`);
  return subtle().verify(PSS, publicKey, signature, await readWhole(file));
}

export async function exportPublicKey(key: CryptoKey): Promise<string> {
  const der = new Uint8Array(await subtle().exportKey('spki', key));
  const body = btoa(String.fromCharCode(...der)).match(/.{1,64}/g)!.join('\n');
  return `-----BEGIN PUBLIC KEY-----\n${body}\n-----END PUBLIC KEY-----\n`;
}

export async function importPublicKey(pem: string): Promise<CryptoKey> {
  const api = subtle(); // outside the try, so its own error is not reported as a bad key
  if (pem.length > MAX_TEXT) throw new Error('The value is too long');
  const match = /^\s*-----BEGIN PUBLIC KEY-----([A-Za-z0-9+/=\s]+)-----END PUBLIC KEY-----\s*$/.exec(pem);
  if (!match) throw new Error('Not a PEM public key (BEGIN PUBLIC KEY)');
  let key: CryptoKey;
  try {
    const der = Uint8Array.from(atob(match[1].replace(/\s+/g, '')), (c) => c.charCodeAt(0));
    key = await api.importKey('spki', der, RSA, true, ['verify']);
  } catch {
    throw new Error('Not a valid RSA public key');
  }
  const { modulusLength, publicExponent } = key.algorithm as RsaHashedKeyAlgorithm;
  if (modulusLength < MIN_RSA_BITS) {
    throw new Error(`RSA keys under ${MIN_RSA_BITS} bits are not accepted`);
  }
  // With exponent 1 anyone can forge a signature; only the usual 65537 is accepted.
  if (Number.parseInt(bufToHex(publicExponent.slice().buffer), 16) !== 65537) {
    throw new Error('Only RSA keys with public exponent 65537 are accepted');
  }
  return key;
}

/** SHA-256 of the key's DER form. Compare it through a channel you trust. */
export async function fingerprint(publicKey: CryptoKey): Promise<string> {
  return bufToHex(await subtle().digest('SHA-256', await subtle().exportKey('spki', publicKey)));
}
