/**
 * Demo-only AES-256-GCM encryption helpers, built to sit next to hashUtils.ts
 * and make the hash-vs-encryption contrast concrete:
 *   - Hashing (hashUtils.ts): one-way, deterministic, no key.
 *   - Encryption (this file): two-way (reversible with the right key),
 *     and non-deterministic output (random salt/IV) even for identical input.
 */

export interface EncryptedPayload {
  ciphertext: string; // base64
  iv: string; // base64
  salt: string; // base64
}

const PBKDF2_ITERATIONS = 150_000;

/**
 * Derives an AES-256-GCM key from a human password using PBKDF2.
 * This is the "key" step that hashing has no equivalent of.
 */
async function deriveKey(password: string, salt: Uint8Array, usages: KeyUsage[]): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

/**
 * Encrypts plaintext with a password. A fresh random salt + IV is generated
 * every call, so encrypting the exact same message twice with the exact
 * same password still produces a different ciphertext — the opposite of
 * a hash function, which always returns the same digest for the same input.
 */
export async function encryptText(plaintext: string, password: string): Promise<EncryptedPayload> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ['encrypt']);

  const encoder = new TextEncoder();
  const ciphertextBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(plaintext));

  return {
    ciphertext: bufToBase64(ciphertextBuffer),
    iv: bufToBase64(iv.buffer),
    salt: bufToBase64(salt.buffer),
  };
}

/**
 * Reverses encryptText given the matching password. This is the key
 * difference from hashing: encryption is designed to be undone, hashing
 * is designed never to be. A wrong password (or tampered ciphertext) throws,
 * because AES-GCM's built-in authentication tag fails to verify.
 */
export async function decryptText(payload: EncryptedPayload, password: string): Promise<string> {
  const salt = new Uint8Array(base64ToBuf(payload.salt));
  const iv = new Uint8Array(base64ToBuf(payload.iv));
  const key = await deriveKey(password, salt, ['decrypt']);
  const ciphertext = base64ToBuf(payload.ciphertext);

  const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return new TextDecoder().decode(plainBuffer);
}

function bufToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

function base64ToBuf(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
