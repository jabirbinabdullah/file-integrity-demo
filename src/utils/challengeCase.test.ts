import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkManifest, findUnlisted } from './batchCheck';
import { EVIDENCE_FILES, MANIFESTS, PUBLIC_KEY_PEM, signatureBytes } from './challengeCase';
import { FILE_KEY, SIGNED_KEY, type TypeFit } from './challengeScore';
import { computeFileHashes } from './hashUtils';
import { inspectFile, readHeader, type Verdict } from './fileSignature';
import { findSkippedLines, parseManifest } from './manifest';
import { fingerprint, importPublicKey, verifyFile } from './signing';

const FINGERPRINT = 'c5904a22b60b68a3e11780fa66ba81ecdd7f4ef71fcdd34611371e3cb407ab85';
const NAMES = ['transfer-log.csv', 'site-photo.jpg', 'report.docx', 'badge.png', 'receipt.pdf'];
const LISTED = NAMES.slice(0, 4);

const files = () => EVIDENCE_FILES.map((f) => new File([f.content()], f.name));
const manifest = (name: string) => MANIFESTS.find((m) => m.name === name)!.text;

it('has the five case files and two manifests', () => {
  expect(EVIDENCE_FILES.map((f) => f.name)).toEqual(NAMES);
  expect(MANIFESTS.map((m) => m.name)).toEqual(['manifest-1.txt', 'manifest-2.txt']);
});

describe('manifests, checked with the app checker', () => {
  // Published SHA-256 of "abc" (FIPS 180), to anchor the hasher the case relies on.
  it('uses a hasher that matches the published vector', async () => {
    const hashes = await computeFileHashes(new File(['abc'], 'abc'));
    expect(hashes.sha256).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it.each([
    ['manifest-1.txt', ['PASS', 'PASS', 'PASS', 'PASS']],
    ['manifest-2.txt', ['FAIL', 'PASS', 'PASS', 'PASS']],
  ])('%s gives the intended results', async (name, statuses) => {
    expect(findSkippedLines(manifest(name))).toEqual([]);
    const results = await checkManifest(parseManifest(manifest(name)), files());
    expect(results.map((r) => r.filename)).toEqual(LISTED);
    expect(results.map((r) => r.status)).toEqual(statuses);
    expect(results.map((r) => r.algorithm)).toEqual(Array(4).fill('SHA-256'));
  });

  it.each(['manifest-1.txt', 'manifest-2.txt'])('%s leaves only receipt.pdf unlisted', (name) => {
    expect(findUnlisted(parseManifest(manifest(name)), NAMES)).toEqual(['receipt.pdf']);
  });

  it('agrees with the answer key on each status', async () => {
    const results = await checkManifest(parseManifest(manifest(SIGNED_KEY.answer)), files());
    const found = Object.fromEntries(NAMES.map((name) => [name, 'unknown']));
    for (const r of results) found[r.filename] = r.status === 'PASS' ? 'matches' : 'differs';
    expect(found).toEqual(Object.fromEntries(Object.entries(FILE_KEY).map(([n, k]) => [n, k.status])));
  });
});

describe('file inspector', () => {
  const CASES: [string, Verdict, TypeFit][] = [
    ['transfer-log.csv', 'UNKNOWN', 'unknown'],
    ['site-photo.jpg', 'MISMATCH', 'contradicts'],
    ['report.docx', 'CONTAINER', 'fits'],
    ['badge.png', 'CONSISTENT', 'fits'],
    ['receipt.pdf', 'CONSISTENT', 'fits'],
  ];

  it.each(CASES)('%s is %s, matching the key "%s"', async (name, verdict, answer) => {
    const file = files().find((f) => f.name === name)!;
    const result = inspectFile(file.name, await readHeader(file));
    expect(result.verdict).toBe(verdict);
    expect(result.warnings).toEqual([]);
    expect(FILE_KEY[name].type).toBe(answer);
  });
});

describe('digital signature, checked with the app', () => {
  const verify = async (name: string) =>
    verifyFile(new File([manifest(name)], name), await importPublicKey(PUBLIC_KEY_PEM), signatureBytes());

  it('is valid for manifest-2.txt only', async () => {
    expect(await verify('manifest-1.txt')).toBe(false);
    expect(await verify('manifest-2.txt')).toBe(true);
    expect(SIGNED_KEY.answer).toBe('manifest-2.txt');
  });

  it('has the expected public key fingerprint', async () => {
    expect(await fingerprint(await importPublicKey(PUBLIC_KEY_PEM))).toBe(FINGERPRINT);
  });
});

describe('openssl CLI', () => {
  let dir = '';
  const at = (name: string) => join(dir, name);

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'challenge-'));
    for (const f of EVIDENCE_FILES) writeFileSync(at(f.name), f.content());
    for (const m of MANIFESTS) writeFileSync(at(m.name), m.text);
    writeFileSync(at('manifest.sig'), signatureBytes());
    writeFileSync(at('public.pem'), PUBLIC_KEY_PEM);
  });
  afterAll(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  const verify = (name: string) =>
    spawnSync(
      'openssl',
      ['dgst', '-sha256', '-sigopt', 'rsa_padding_mode:pss', '-sigopt', 'rsa_pss_saltlen:32', '-verify', at('public.pem'), '-signature', at('manifest.sig'), at(name)],
      { encoding: 'utf8' },
    );

  it('accepts the signature for manifest-2.txt', () => {
    const result = verify('manifest-2.txt');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Verified OK');
  });

  it('rejects the signature for manifest-1.txt', () => {
    const result = verify('manifest-1.txt');
    expect(result.status).toBe(1);
    expect(result.stdout + result.stderr).toMatch(/verification failure/i);
  });

  it('computes the same key fingerprint', () => {
    const der = execFileSync('openssl', ['pkey', '-pubin', '-in', at('public.pem'), '-outform', 'DER']);
    expect(createHash('sha256').update(der).digest('hex')).toBe(FINGERPRINT);
  });

  it('computes the file hashes written in the manifests', () => {
    const sha256 = (name: string) => execFileSync('openssl', ['dgst', '-sha256', '-r', at(name)], { encoding: 'utf8' }).slice(0, 64);
    for (const entry of parseManifest(manifest('manifest-1.txt'))) {
      expect(sha256(entry.filename), entry.filename).toBe(entry.expectedHash);
    }
    const [changed, ...same] = parseManifest(manifest('manifest-2.txt'));
    expect(sha256(changed.filename)).not.toBe(changed.expectedHash);
    for (const entry of same) expect(sha256(entry.filename), entry.filename).toBe(entry.expectedHash);
  });
});

it('ships no private key in the application source', () => {
  const sources = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>;
  expect(Object.keys(sources)).toContain('./challengeCase.ts');
  expect(Object.entries(sources).filter(([, text]) => text.includes('PRIVATE KEY')).map(([path]) => path)).toEqual([]);
});
