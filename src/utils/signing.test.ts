import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, createPublicKey } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  MAX_SIGN_BYTES,
  computeHmac,
  exportPublicKey,
  fingerprint,
  generateHmacKey,
  generateSigningKeys,
  hexToBytes,
  importPublicKey,
  signFile,
  verifyFile,
  verifyHmac,
} from './signing';

const text = (s: string) => new Blob([s]);
const repeat = (byte: string, count: number) => byte.repeat(count);
const ascii = (s: string) => new TextEncoder().encode(s);
const bytes = (byte: number, count: number) => new Uint8Array(count).fill(byte);

/** RFC 4231, HMAC-SHA-256. Case 5 (truncated output) is not something the app offers. */
const RFC4231 = [
  {
    name: 'case 1',
    key: repeat('0b', 20),
    data: ascii('Hi There'),
    tag: 'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
  },
  {
    name: 'case 2',
    key: '4a656665', // "Jefe"
    data: ascii('what do ya want for nothing?'),
    tag: '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
  },
  {
    name: 'case 3',
    key: repeat('aa', 20),
    data: bytes(0xdd, 50),
    tag: '773ea91e36800e46854db8ebd09181a72959098b3ef8c122d9635514ced565fe',
  },
  {
    name: 'case 4',
    key: '0102030405060708090a0b0c0d0e0f10111213141516171819',
    data: bytes(0xcd, 50),
    tag: '82558a389a443c0ea4cc819899f2083a85f0faa3e578f8077a2e3ff46729665b',
  },
  {
    name: 'case 6',
    key: repeat('aa', 131),
    data: ascii('Test Using Larger Than Block-Size Key - Hash Key First'),
    tag: '60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54',
  },
  {
    name: 'case 7',
    key: repeat('aa', 131),
    data: ascii(
      'This is a test using a larger than block-size key and a larger than block-size data. The key needs to be hashed before being used by the HMAC algorithm.',
    ),
    tag: '9b09ffa71b942fcb27635fbcd5b0e944bfdc63644f0713938a7f51535c3a35e2',
  },
];

/*
 * Made once with OpenSSL 3.0.13; the private key was deleted afterwards.
 *   openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out priv.pem
 *   openssl pkey -in priv.pem -pubout -out pub.pem
 *   openssl dgst -sha256 -sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:32 -sign priv.pem -out sig.bin msg.txt
 *   openssl pkey -pubin -in pub.pem -outform DER | sha256sum
 */
const FIXED_TEXT = 'File Integrity Studio fixed signature vector\n';
const FIXED_PEM = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAus3uCdld7QsLrstLMFCh
/fSRhv/DXUjUZqZEI+4IwUcoXfrm9zLS9D/e9u1s4Snb+SxjW05wOXP8V7TqDTSt
2Er6vvoDvSfT/85lWGnmW4BibODb+rmwwdG8CQf/xVr1n1M8esoAnl+i1pSf9okK
jNiRXpgIoZlQhxfLx5CHO3hqmEulwxYJuDDuhFrbJkXGN4bB30f5dZjh14w52gTN
pYA1mOVuoB+5PqXLQhx3eso48tUh1E2kVe4LR1pPR+VTDnvdjBgYu7bhOGyy78q7
Rt9sYVGypp8i7+GsrcN5K1+T14rfs/WbDMFmcxI8w75h61o7/+wsy84iYjV/R7Qj
PQIDAQAB
-----END PUBLIC KEY-----
`;
const FIXED_SIGNATURE = Uint8Array.from(
  atob(
    'Qlx351tNRSBXDe1niOc2zZ0W7cSpSDaxFYMDJo9WythN8tLYrNHNtGNhFnJY16hiLmaaqlG5Sa83AU7AChHvRRIOGEx5+2x9j7A3jhhjFhUJx6ViFdPdFzYuuX57yzLUl2aWq7NNWw7cr+6EoGSgD+mBabPaL+pURyaZTDc6FuHCtpAvKfryoiFZG3P5p8i+m1FOaZRkntzfCl70kqWOMgBuYE6qckVOCzppkBSaqizKllDrFYMqjIT43rfGMYCFVsrR//MlYBYKRXffWkndXYI9+OGFk3Y4k9OOAvBjZbKkyPeafoUUn42fo9bpcVCR7Hv8rLgeNEQAxsw5Pvxn1A==',
  ),
  (c) => c.charCodeAt(0),
);
const FIXED_FINGERPRINT = '7d9dbb6577bf218aa570b8ec0dc3b4972c77780fdf6392698b27d89f8e5678de';

// Keys made in memory for this run only; nothing is written to disk.
const spki = { type: 'spki', format: 'pem' } as const;
const pkcs8 = { type: 'pkcs8', format: 'pem' } as const;
const rsaPair = (modulusLength: number) =>
  generateKeyPairSync('rsa', { modulusLength, publicKeyEncoding: spki, privateKeyEncoding: pkcs8 });

let keys: CryptoKeyPair;
let otherKeys: CryptoKeyPair;
beforeAll(async () => {
  [keys, otherKeys] = await Promise.all([generateSigningKeys(), generateSigningKeys()]);
}, 60_000);

afterEach(() => vi.unstubAllGlobals());

describe('hexToBytes', () => {
  it('reads both cases and ignores whitespace', () => {
    expect(Array.from(hexToBytes(' 00 fF\n10\tAb '))).toEqual([0, 255, 16, 171]);
  });

  it.each(['', '  \n', 'abc', 'zz', '0x10', '12:34', 'ab-cd'])('rejects %j', (bad) => {
    expect(() => hexToBytes(bad)).toThrow('Not a valid hexadecimal value');
  });
});

describe('HMAC-SHA-256', () => {
  it.each(RFC4231)('matches RFC 4231 $name', async ({ key, data, tag }) => {
    expect(await computeHmac(new Blob([data]), key)).toBe(tag);
    expect(await verifyHmac(new Blob([data]), key, tag)).toBe(true);
  });

  it('makes a different 32-byte key each time', () => {
    const a = generateHmacKey();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(generateHmacKey()).not.toBe(a);
  });

  const [{ key, tag }] = RFC4231;

  it('rejects an altered file', async () => {
    expect(await verifyHmac(text('Hi there'), key, tag)).toBe(false);
  });

  it('rejects a wrong key', async () => {
    expect(await verifyHmac(text('Hi There'), repeat('0c', 20), tag)).toBe(false);
  });

  it('rejects a damaged tag, and cannot check a truncated one', async () => {
    expect(await verifyHmac(text('Hi There'), key, `a${tag.slice(1)}`)).toBe(false);
    await expect(verifyHmac(text('Hi There'), key, tag.slice(0, 32))).rejects.toThrow('32 bytes');
  });

  it('throws for bad hex in the key or the tag', async () => {
    await expect(computeHmac(text('x'), 'not hex')).rejects.toThrow('hexadecimal');
    await expect(computeHmac(text('x'), '')).rejects.toThrow('hexadecimal');
    await expect(verifyHmac(text('x'), 'abc', tag)).rejects.toThrow('hexadecimal');
    await expect(verifyHmac(text('x'), key, 'xyz')).rejects.toThrow('hexadecimal');
  });
});

describe('RSA-PSS signatures', () => {
  it('accepts the fixed openssl signature', async () => {
    const publicKey = await importPublicKey(FIXED_PEM);
    expect(await verifyFile(text(FIXED_TEXT), publicKey, FIXED_SIGNATURE)).toBe(true);
  });

  it('rejects an altered file', async () => {
    const publicKey = await importPublicKey(FIXED_PEM);
    expect(await verifyFile(text(FIXED_TEXT.replace('F', 'f')), publicKey, FIXED_SIGNATURE)).toBe(false);
  });

  it('rejects a wrong key', async () => {
    // A 2048-bit signature cannot even be checked against a 3072-bit key.
    await expect(verifyFile(text(FIXED_TEXT), keys.publicKey, FIXED_SIGNATURE)).rejects.toThrow('384 bytes');
    const signature = await signFile(text('a'), keys.privateKey);
    expect(await verifyFile(text('a'), otherKeys.publicKey, signature)).toBe(false);
  });

  it('rejects a damaged signature, and cannot check a truncated or empty one', async () => {
    const publicKey = await importPublicKey(FIXED_PEM);
    const flipped = FIXED_SIGNATURE.slice();
    flipped[100] ^= 1;
    expect(await verifyFile(text(FIXED_TEXT), publicKey, flipped)).toBe(false);
    for (const signature of [FIXED_SIGNATURE.slice(0, -1), new Uint8Array(0)]) {
      await expect(verifyFile(text(FIXED_TEXT), publicKey, signature)).rejects.toThrow('256');
    }
  });

  it('refuses a public key with exponent 1, which would accept forged signatures', async () => {
    const jwk = createPublicKey(FIXED_PEM).export({ format: 'jwk' });
    const weak = createPublicKey({ key: { ...jwk, e: 'AQ' }, format: 'jwk' }).export(spki) as string;
    await expect(importPublicKey(weak)).rejects.toThrow('65537');
  });

  it('refuses oversized pasted text', async () => {
    await expect(importPublicKey('x'.repeat(20_000))).rejects.toThrow('too long');
    await expect(computeHmac(text('x'), 'a'.repeat(20_000))).rejects.toThrow('too long');
  });

  it('signs with a 3072-bit key and verifies through the exported PEM', async () => {
    const signature = await signFile(text('isi berkas'), keys.privateKey);
    expect(signature).toHaveLength(384);
    const publicKey = await importPublicKey(await exportPublicKey(keys.publicKey));
    expect(await verifyFile(text('isi berkas'), publicKey, signature)).toBe(true);
  });

  it('does not let the private key be exported', async () => {
    expect(keys.privateKey.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('pkcs8', keys.privateKey)).rejects.toThrow();
    await expect(crypto.subtle.exportKey('jwk', keys.privateKey)).rejects.toThrow();
  });
});

describe('public key import', () => {
  it('matches the openssl DER SHA-256 fingerprint', async () => {
    expect(await fingerprint(await importPublicKey(FIXED_PEM))).toBe(FIXED_FINGERPRINT);
  });

  it('accepts CRLF line endings and surrounding blank lines', async () => {
    const pem = `\r\n  ${FIXED_PEM.replace(/\n/g, '\r\n')}\r\n`;
    expect(await fingerprint(await importPublicKey(pem))).toBe(FIXED_FINGERPRINT);
  });

  it.each([
    ['an empty string', ''],
    ['plain text', 'hello'],
    ['a missing footer', FIXED_PEM.replace('-----END PUBLIC KEY-----', '')],
    ['two keys', FIXED_PEM + FIXED_PEM],
    ['text before the header', `note\n${FIXED_PEM}`],
  ])('rejects %s', async (_name, pem) => {
    await expect(importPublicKey(pem)).rejects.toThrow('Not a PEM public key');
  });

  it.each([
    ['broken base64', '-----BEGIN PUBLIC KEY-----\nA===\n-----END PUBLIC KEY-----'],
    ['base64 that is not a key', '-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----'],
    ['a truncated key', FIXED_PEM.replace('PQIDAQAB\n', '')],
  ])('rejects %s', async (_name, pem) => {
    await expect(importPublicKey(pem)).rejects.toThrow('Not a valid RSA public key');
  });

  it('rejects a private key', async () => {
    const { privateKey } = rsaPair(2048);
    await expect(importPublicKey(privateKey)).rejects.toThrow('Not a PEM public key');
  });

  it('rejects an EC public key', async () => {
    const { publicKey } = generateKeyPairSync('ec', {
      namedCurve: 'P-256',
      publicKeyEncoding: spki,
      privateKeyEncoding: pkcs8,
    });
    await expect(importPublicKey(publicKey)).rejects.toThrow('Not a valid RSA public key');
  });

  it.each([1024, 2040])('rejects a %i-bit RSA key', async (bits) => {
    await expect(importPublicKey(rsaPair(bits).publicKey)).rejects.toThrow('under 2048 bits');
  });
});

describe('file reading limits', () => {
  const operations: [string, (file: Blob) => Promise<unknown>][] = [
    ['computeHmac', (file) => computeHmac(file, '00')],
    ['verifyHmac', (file) => verifyHmac(file, '00', '00'.repeat(32))],
    ['signFile', (file) => signFile(file, keys.privateKey)],
    ['verifyFile', (file) => verifyFile(file, keys.publicKey, new Uint8Array(384))],
  ];
  const fakeBlob = (size: number) => {
    const arrayBuffer = vi.fn(async () => new ArrayBuffer(1));
    return { file: { size, arrayBuffer } as unknown as Blob, arrayBuffer };
  };

  it('sets the limit at 200 MB', () => {
    expect(MAX_SIGN_BYTES).toBe(200 * 1024 * 1024);
  });

  it.each(operations)('%s rejects an oversized file without reading it', async (_name, run) => {
    const { file, arrayBuffer } = fakeBlob(MAX_SIGN_BYTES + 1);
    await expect(run(file)).rejects.toThrow('200 MB limit');
    expect(arrayBuffer).not.toHaveBeenCalled();
  });

  // A file of exactly the limit passes the size check, so it gets read (and here comes up short).
  it.each(operations)('%s rejects a short read', async (_name, run) => {
    const { file, arrayBuffer } = fakeBlob(MAX_SIGN_BYTES);
    await expect(run(file)).rejects.toThrow('could not be read completely');
    expect(arrayBuffer).toHaveBeenCalledOnce();
  });

  it('explains when Web Crypto is not available', async () => {
    vi.stubGlobal('crypto', {});
    await expect(computeHmac(text('x'), '00')).rejects.toThrow('HTTPS or localhost');
  });
});

describe('cross-check with the openssl command', () => {
  // Includes every byte value, so binary handling is covered too.
  const content = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);
  let dir: string;
  const path = (name: string) => join(dir, name);
  const openssl = (...args: string[]) => execFileSync('openssl', args, { stdio: 'pipe' });

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'signing-'));
    writeFileSync(path('file.bin'), content);
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  const opensslVerify = () =>
    openssl(
      'dgst', '-sha256', '-sigopt', 'rsa_padding_mode:pss', '-sigopt', 'rsa_pss_saltlen:32',
      '-verify', path('public.pem'), '-signature', path('file.sig'), path('file.bin'),
    ).toString();

  it('openssl verifies a signature made by the app', async () => {
    writeFileSync(path('public.pem'), await exportPublicKey(keys.publicKey));
    writeFileSync(path('file.sig'), await signFile(new Blob([content]), keys.privateKey));
    expect(opensslVerify()).toContain('Verified OK');

    const der = openssl('pkey', '-pubin', '-in', path('public.pem'), '-outform', 'DER');
    writeFileSync(path('public.der'), der);
    const digest = openssl('dgst', '-sha256', '-r', path('public.der')).toString().split(' ')[0];
    expect(await fingerprint(keys.publicKey)).toBe(digest);
  });

  it('openssl computes the same HMAC as the app', async () => {
    const key = generateHmacKey();
    const output = openssl('dgst', '-sha256', '-mac', 'HMAC', '-macopt', `hexkey:${key}`, '-r', path('file.bin'));
    expect(await computeHmac(new Blob([content]), key)).toBe(output.toString().split(' ')[0]);
  });
});
