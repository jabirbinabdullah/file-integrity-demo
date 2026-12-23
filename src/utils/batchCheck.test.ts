import { describe, expect, it } from 'vitest';
import batchVerifierSource from '../components/BatchVerifier.tsx?raw';
import { checkManifest, createLatestGuard, type ManifestItem } from './batchCheck';
import type { HashResult } from './hashUtils';
import { parseManifest } from './manifest';

// Published digests of "abc": RFC 1321 (MD5) and FIPS 180 examples (SHA-1, SHA-2).
const ABC: HashResult = {
  md5: '900150983cd24fb0d6963f7d28e17f72',
  sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
  sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  sha512:
    'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a' +
    '2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
};
// SHA-256 of zero bytes (NIST example).
const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

const abcFile = (name: string) => new File(['abc'], name);
const entry = (expectedHash: string, filename: string) => ({ expectedHash, filename });

describe('checkManifest', () => {
  it('reports PASS, FAIL and MISSING in manifest order', async () => {
    const results = await checkManifest(
      [
        entry(ABC.sha256, 'good.txt'),
        entry(EMPTY_SHA256, 'changed.txt'),
        entry(ABC.sha256, 'absent.txt'),
      ],
      [abcFile('changed.txt'), abcFile('good.txt')],
    );

    expect(results).toEqual([
      { expectedHash: ABC.sha256, filename: 'good.txt', actualHash: ABC.sha256, status: 'PASS' },
      { expectedHash: EMPTY_SHA256, filename: 'changed.txt', actualHash: ABC.sha256, status: 'FAIL' },
      { expectedHash: ABC.sha256, filename: 'absent.txt', status: 'MISSING' },
    ]);
  });

  it.each([
    ['MD5', 32, ABC.md5],
    ['SHA-1', 40, ABC.sha1],
    ['SHA-256', 64, ABC.sha256],
    ['SHA-512', 128, ABC.sha512],
  ])('uses %s for a %i character hash', async (_name, length, published) => {
    expect(published).toHaveLength(length);

    const [result] = await checkManifest([entry(published, 'abc.txt')], [abcFile('abc.txt')]);

    expect(result.status).toBe('PASS');
    expect(result.actualHash).toBe(published);
  });

  it('accepts an uppercase expected hash', async () => {
    const [result] = await checkManifest(
      [entry(ABC.sha256.toUpperCase(), 'abc.txt')],
      [abcFile('abc.txt')],
    );
    expect(result.status).toBe('PASS');
  });

  it('records FAIL without a hash when hashing throws, and checks the remaining files', async () => {
    const hashFile = async (file: File) => {
      if (file.name === 'broken.txt') throw new Error('cannot read');
      return ABC;
    };

    const results = await checkManifest(
      [entry(ABC.sha256, 'broken.txt'), entry(ABC.sha256, 'good.txt')],
      [abcFile('broken.txt'), abcFile('good.txt')],
      hashFile,
    );

    expect(results).toEqual([
      { expectedHash: ABC.sha256, filename: 'broken.txt', status: 'FAIL' },
      { expectedHash: ABC.sha256, filename: 'good.txt', actualHash: ABC.sha256, status: 'PASS' },
    ]);
  });
});

describe('createLatestGuard', () => {
  it('keeps only the newest run valid', () => {
    const startRun = createLatestGuard();
    const first = startRun();
    expect(first()).toBe(true);

    const second = startRun();
    expect(first()).toBe(false);
    expect(second()).toBe(true);
  });

  it('keeps separate guards independent', () => {
    const first = createLatestGuard()();
    createLatestGuard()();
    expect(first()).toBe(true);
  });

  it('drops the result of an older run that finishes last', async () => {
    const startRun = createLatestGuard();
    let shown: ManifestItem[] = [];
    let releaseOld = () => {};
    const oldGate = new Promise<void>((resolve) => (releaseOld = resolve));

    // Same pattern as runBatchCheck in BatchVerifier.tsx.
    const run = async (filename: string, wait: Promise<void>) => {
      const isLatest = startRun();
      const evaluated = await checkManifest(
        [entry(ABC.sha256, filename)],
        [abcFile(filename)],
        async () => {
          await wait;
          return ABC;
        },
      );
      if (isLatest()) shown = evaluated;
    };

    const older = run('old.txt', oldGate);
    const newer = run('new.txt', Promise.resolve());
    await newer;
    releaseOld();
    await older;

    expect(shown.map((r) => r.filename)).toEqual(['new.txt']);
  });
});

describe('BatchVerifier demo data', () => {
  // Reads the manifest and file contents from the component source, so the test
  // follows the real demo without exporting anything from application code.
  const manifest = /const SAMPLE_MANIFEST = `([^`]*)`/.exec(batchVerifierSource)?.[1] ?? '';
  const demoFiles = [
    ...batchVerifierSource.matchAll(/new File\(\s*\[("(?:[^"\\]|\\.)*")\],\s*"([^"]+)"/g),
  ].map(([, content, name]) => new File([JSON.parse(content) as string], name));

  it('finds the manifest and the three demo files in the source', () => {
    expect(parseManifest(manifest)).toHaveLength(4);
    expect(demoFiles.map((f) => f.name)).toEqual([
      'confidential_document.txt',
      'software_release_v1.0.tar.gz',
      'server_config.ini',
    ]);
  });

  it('gives 2 PASS, 1 FAIL and 1 MISSING', async () => {
    const results = await checkManifest(parseManifest(manifest), demoFiles);

    expect(results.map((r) => [r.filename, r.status])).toEqual([
      ['confidential_document.txt', 'PASS'],
      ['software_release_v1.0.tar.gz', 'PASS'],
      ['empty_config.json', 'MISSING'],
      ['server_config.ini', 'FAIL'],
    ]);
  });

  // Expected values come from coreutils sha256sum, not from the application code.
  it('uses manifest hashes that match sha256sum', () => {
    expect(parseManifest(manifest).map((e) => e.expectedHash)).toEqual([
      // printf 'Account Balance: $10,000,000\nAuthor: Alice\nStatus: Approved\n'
      '4a1aaf6df66362bc05ca7c8b28d439d4e45459ab03e8bd6a2f9932eb84dd01eb',
      // printf 'Building simulated release archive...\nBinary data payload 0x89 0x50 0x4E 0x47\n'
      '2605fb49ec024e24ec018fb0905b768311b207b81db7a4a0dd60fae4ff4f7c28',
      EMPTY_SHA256,
      // printf 'server_port=443\nallow_root_login=no\n' (the unmodified config)
      'c80dfb778ddc7cffdb43e0a79e86340b8808476d2b940a1b25a1708e503a0829',
    ]);
  });
});
