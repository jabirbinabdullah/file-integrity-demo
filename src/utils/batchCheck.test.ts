import { describe, expect, it } from 'vitest';
import batchVerifierSource from '../components/BatchVerifier.tsx?raw';
import {
  addFiles,
  checkManifest,
  findUnlisted,
  type ManifestItem,
} from './batchCheck';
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
      { expectedHash: ABC.sha256, filename: 'good.txt', actualHash: ABC.sha256, algorithm: 'SHA-256', status: 'PASS' },
      { expectedHash: EMPTY_SHA256, filename: 'changed.txt', actualHash: ABC.sha256, algorithm: 'SHA-256', status: 'FAIL' },
      { expectedHash: ABC.sha256, filename: 'absent.txt', status: 'MISSING' },
    ]);
  });

  it.each([
    ['MD5', 32, ABC.md5],
    ['SHA-1', 40, ABC.sha1],
    ['SHA-256', 64, ABC.sha256],
    ['SHA-512', 128, ABC.sha512],
  ])('uses %s for a %i character hash', async (name, length, published) => {
    expect(published).toHaveLength(length);

    const [result] = await checkManifest([entry(published, 'abc.txt')], [abcFile('abc.txt')]);

    expect(result.status).toBe('PASS');
    expect(result.actualHash).toBe(published);
    expect(result.algorithm).toBe(name);
  });

  // The algorithm follows the length of the expected hash, also when the content differs.
  it.each([
    // Published digests of zero bytes: RFC 1321 (MD5) and NIST examples (SHA-1, SHA-2).
    ['MD5', 'd41d8cd98f00b204e9800998ecf8427e'],
    ['SHA-1', 'da39a3ee5e6b4b0d3255bfef95601890afd80709'],
    ['SHA-256', EMPTY_SHA256],
    [
      'SHA-512',
      'cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce' +
        '47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e',
    ],
  ])('records %s on a FAIL result', async (name, otherHash) => {
    const [result] = await checkManifest([entry(otherHash, 'abc.txt')], [abcFile('abc.txt')]);

    expect(result.status).toBe('FAIL');
    expect(result.algorithm).toBe(name);
  });

  it.each([
    ['MD5', ABC.md5],
    ['SHA-1', ABC.sha1],
    ['SHA-256', ABC.sha256],
    ['SHA-512', ABC.sha512],
  ])('records no algorithm for a MISSING file with a %s hash', async (_name, hash) => {
    const [result] = await checkManifest([entry(hash, 'absent.txt')], []);

    expect(result.status).toBe('MISSING');
    expect(result).not.toHaveProperty('algorithm');
  });

  it('accepts an uppercase expected hash', async () => {
    const [result] = await checkManifest(
      [entry(ABC.sha256.toUpperCase(), 'abc.txt')],
      [abcFile('abc.txt')],
    );
    expect(result.status).toBe('PASS');
  });

  it('records ERROR without a hash when hashing throws, and checks the remaining files', async () => {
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
      {
        expectedHash: ABC.sha256,
        filename: 'broken.txt',
        status: 'ERROR',
        error: 'The file could not be read or hashed',
      },
      { expectedHash: ABC.sha256, filename: 'good.txt', actualHash: ABC.sha256, algorithm: 'SHA-256', status: 'PASS' },
    ]);
  });
});

// A file that cannot be checked must never look like a file that was changed.
describe('checkManifest ERROR is never FAIL', () => {
  const unreadable = () => {
    const file = abcFile('locked.bin');
    const reject = () => Promise.reject(new DOMException('denied', 'NotReadableError'));
    Object.defineProperty(file, 'arrayBuffer', { value: reject });
    Object.defineProperty(file, 'slice', { value: () => ({ arrayBuffer: reject }) });
    return file;
  };

  it.each([
    ['MD5', ABC.md5],
    ['SHA-1', ABC.sha1],
    ['SHA-256', ABC.sha256],
    ['SHA-512', ABC.sha512],
  ])('reports an unreadable file as ERROR for %s (real hashing code)', async (_name, hash) => {
    const [result] = await checkManifest([entry(hash, 'locked.bin')], [unreadable()]);

    expect(result.status).toBe('ERROR');
    expect(result.error).toBe('The file could not be read or hashed');
    expect(result).not.toHaveProperty('actualHash');
    expect(result).not.toHaveProperty('algorithm');
  });

  it.each([
    [
      'throws synchronously',
      (): Promise<HashResult> => {
        throw new Error('boom');
      },
    ],
    ['rejects with a non-Error value', (): Promise<HashResult> => Promise.reject('boom')],
  ])('reports ERROR when the hash function %s', async (_name, hashFile) => {
    const [result] = await checkManifest(
      [entry(ABC.sha256, 'abc.txt')],
      [abcFile('abc.txt')],
      hashFile,
    );
    expect(result.status).toBe('ERROR');
    expect(result).not.toHaveProperty('algorithm');
  });

  it.each([
    // FIPS 180 example digests of "abc" for algorithms the app does not compute.
    ['SHA-224', '23097d223405d8228642a477bda255b32aadbce4bda0b3f7e36c9da7'],
    [
      'SHA-384',
      'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded163' +
        '1a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
    ],
    ['a truncated SHA-256', ABC.sha256.slice(0, -1)],
    ['an over-long SHA-256', `${ABC.sha256}0`],
    ['64 characters that are not hex', 'z'.repeat(64)],
    ['a "sha256:" prefix', `sha256:${ABC.sha256}`],
  ])('reports %s as an unsupported format without hashing', async (_name, hash) => {
    let calls = 0;
    const [result] = await checkManifest(
      [entry(hash, 'abc.txt')],
      [abcFile('abc.txt')],
      async () => {
        calls++;
        return ABC;
      },
    );

    expect(result.status).toBe('ERROR');
    expect(result.error).toMatch(/^Unsupported hash format/);
    expect(result).not.toHaveProperty('actualHash');
    expect(result).not.toHaveProperty('algorithm');
    expect(calls).toBe(0);
  });

  it('reports ERROR for an unsupported hash even when the named file is not loaded', async () => {
    const [result] = await checkManifest([entry('xyz', 'absent.txt')], []);
    expect(result.status).toBe('ERROR');
  });
});

describe('checkManifest file name matching', () => {
  const statusOf = async (manifestName: string, fileName: string) => {
    const [result] = await checkManifest(
      parseManifest(`${ABC.sha256}  ${manifestName}`),
      [abcFile(fileName)],
    );
    return result.status;
  };

  it.each([
    ['letter case', 'Bukti.txt', 'bukti.txt'],
    ['a double space against a single space', 'laporan  akhir.txt', 'laporan akhir.txt'],
    ['a single space against a double space', 'laporan akhir.txt', 'laporan  akhir.txt'],
    ['a leading space', ' bukti.txt', 'bukti.txt'],
  ])('does not match names that differ in %s', async (_name, listed, loaded) => {
    expect(await statusOf(listed, loaded)).toBe('MISSING');
  });

  it.each(['laporan  akhir.txt', ' bukti.txt', 'a   b  c.bin', '__proto__'])(
    'matches the exact name "%s"',
    async (name) => {
      expect(await statusOf(name, name)).toBe('PASS');
    },
  );

  it('checks names that differ only in case against their own file', async () => {
    const results = await checkManifest(
      [entry(ABC.sha256, 'A.txt'), entry(ABC.sha256, 'a.txt')],
      [new File(['changed'], 'a.txt'), abcFile('A.txt')],
    );
    expect(results.map((r) => r.status)).toEqual(['PASS', 'FAIL']);
  });

  it('matches a sha256sum binary-mode line to the name without "*"', async () => {
    const [result] = await checkManifest(parseManifest(`${ABC.sha256} *abc.bin`), [
      abcFile('abc.bin'),
    ]);
    expect(result.status).toBe('PASS');
  });
});

describe('addFiles', () => {
  it('adds new files without reporting a replacement', () => {
    const a = abcFile('a.txt');
    const b = abcFile('b.txt');
    const { files, replaced } = addFiles(new Map(), [a, b]);

    expect([...files]).toEqual([
      ['a.txt', a],
      ['b.txt', b],
    ]);
    expect(replaced).toEqual([]);
  });

  it('keeps the later file and reports the name, without changing the old map', () => {
    const first = abcFile('a.txt');
    const second = new File(['changed'], 'a.txt');
    const before = new Map([['a.txt', first]]);
    const { files, replaced } = addFiles(before, [second]);

    expect(files.get('a.txt')).toBe(second);
    expect(before.get('a.txt')).toBe(first);
    expect(replaced).toEqual(['a.txt']);
  });

  it('reports a name repeated within one selection', () => {
    const { files, replaced } = addFiles(new Map(), [abcFile('a.txt'), abcFile('a.txt')]);
    expect(files.size).toBe(1);
    expect(replaced).toEqual(['a.txt']);
  });

  it('treats names that differ in case or spacing as different files', () => {
    const names = ['A.txt', 'a.txt', 'a  b', 'a b'];
    const { files, replaced } = addFiles(new Map(), names.map(abcFile));

    expect([...files.keys()]).toEqual(names);
    expect(replaced).toEqual([]);
  });

  it('handles "__proto__" and other built-in object names like any other file', () => {
    const names = ['__proto__', 'constructor', 'toString'];
    const first = addFiles(new Map(), names.map(abcFile));

    expect([...first.files.keys()]).toEqual(names);
    expect(first.replaced).toEqual([]);
    expect(addFiles(first.files, [abcFile('__proto__')]).replaced).toEqual(['__proto__']);
  });
});

describe('findUnlisted', () => {
  it('returns only the loaded names that no entry lists, in loading order', () => {
    const entries = [entry(ABC.sha256, 'listed.txt'), entry(ABC.sha256, 'not-loaded.txt')];
    expect(findUnlisted(entries, ['z.txt', 'listed.txt', 'a.txt'])).toEqual(['z.txt', 'a.txt']);
  });

  it('compares case and spaces exactly', () => {
    const entries = parseManifest(`${ABC.sha256}  Lap  Akhir.txt`);
    expect(findUnlisted(entries, ['Lap  Akhir.txt', 'lap  akhir.txt', 'Lap Akhir.txt'])).toEqual([
      'lap  akhir.txt',
      'Lap Akhir.txt',
    ]);
  });

  it('handles a file named "__proto__"', () => {
    expect(findUnlisted([], ['__proto__'])).toEqual(['__proto__']);
    expect(findUnlisted([entry(ABC.sha256, '__proto__')], ['__proto__'])).toEqual([]);
  });

  it('does not count the "*" marker as part of a listed name', () => {
    expect(findUnlisted(parseManifest(`${ABC.sha256} *abc.bin`), ['abc.bin'])).toEqual([]);
  });

  it('returns every file for an empty manifest and nothing for no files', () => {
    expect(findUnlisted([], ['a.txt'])).toEqual(['a.txt']);
    expect(findUnlisted([entry(ABC.sha256, 'a.txt')], [])).toEqual([]);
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

/** A hash function that records each call and always answers with the "abc" digests. */
const recordingHash = () => {
  const calls: string[] = [];
  const hashFile = async (file: File): Promise<HashResult> => {
    calls.push(file.name);
    return ABC;
  };
  return { calls, hashFile };
};

describe('checkManifest hashes each file once per run', () => {
  const lines = [
    entry(ABC.md5, 'a.txt'),
    entry(ABC.sha1, 'a.txt'),
    entry(EMPTY_SHA256, 'a.txt'),
    entry(ABC.sha256, 'b.txt'),
    entry(ABC.sha512, 'a.txt'),
    entry(ABC.sha256.toUpperCase(), 'a.txt'),
  ];
  const expected = [
    ['a.txt', 'PASS', 'MD5', ABC.md5],
    ['a.txt', 'PASS', 'SHA-1', ABC.sha1],
    ['a.txt', 'FAIL', 'SHA-256', ABC.sha256],
    ['b.txt', 'PASS', 'SHA-256', ABC.sha256],
    ['a.txt', 'PASS', 'SHA-512', ABC.sha512],
    ['a.txt', 'PASS', 'SHA-256', ABC.sha256],
  ];
  const summary = (results: ManifestItem[]) =>
    results.map((r) => [r.filename, r.status, r.algorithm, r.actualHash]);

  it('gives every line its own status and algorithm from one hash per file', async () => {
    const { calls, hashFile } = recordingHash();

    const results = await checkManifest(lines, [abcFile('a.txt'), abcFile('b.txt')], hashFile);

    expect(summary(results)).toEqual(expected);
    expect(calls).toEqual(['a.txt', 'b.txt']);
  });

  it('gives the same published digests with the real hashing code', async () => {
    const results = await checkManifest(lines, [abcFile('a.txt'), abcFile('b.txt')]);

    expect(summary(results)).toEqual(expected);
  });

  it('gives ERROR on every line of a failing file, trying it only once', async () => {
    const calls: string[] = [];
    const hashFile = async (file: File) => {
      calls.push(file.name);
      if (file.name === 'broken.txt') throw new Error('cannot read');
      return ABC;
    };

    const results = await checkManifest(
      [
        entry(ABC.md5, 'broken.txt'),
        entry(ABC.sha256, 'good.txt'),
        entry(ABC.sha1, 'broken.txt'),
        entry(ABC.sha512, 'broken.txt'),
      ],
      [abcFile('broken.txt'), abcFile('good.txt')],
      hashFile,
    );

    expect(results.map((r) => r.status)).toEqual(['ERROR', 'PASS', 'ERROR', 'ERROR']);
    for (const r of results.filter((r) => r.filename === 'broken.txt')) {
      expect(r.error).toBe('The file could not be read or hashed');
      expect(r).not.toHaveProperty('actualHash');
      expect(r).not.toHaveProperty('algorithm');
    }
    expect(calls).toEqual(['broken.txt', 'good.txt']);
  });

  it('hashes again in a separate run', async () => {
    const { calls, hashFile } = recordingHash();
    const file = abcFile('a.txt');

    await checkManifest([entry(ABC.sha256, 'a.txt')], [file], hashFile);
    await checkManifest([entry(ABC.sha256, 'a.txt')], [file], hashFile);

    expect(calls).toEqual(['a.txt', 'a.txt']);
  });

  it('does not keep a failure for the next run', async () => {
    const file = abcFile('a.txt');
    let calls = 0;
    const hashFile = async () => {
      if (++calls === 1) throw new Error('busy');
      return ABC;
    };

    const [first] = await checkManifest([entry(ABC.sha256, 'a.txt')], [file], hashFile);
    const [second] = await checkManifest([entry(ABC.sha256, 'a.txt')], [file], hashFile);

    expect([first.status, second.status]).toEqual(['ERROR', 'PASS']);
  });
});

// A cancelled check says nothing about a file, so it must reject and never give rows.
describe('checkManifest abort', () => {
  const lines = [entry(ABC.sha256, 'a.txt'), entry(ABC.sha256, 'b.txt')];
  const files = () => [abcFile('a.txt'), abcFile('b.txt')];
  const aborted = { name: 'AbortError' };

  it.each([
    ['entries to hash', lines],
    ['only an unsupported hash', [entry('xyz', 'a.txt')]],
    ['only a missing file', [entry(ABC.sha256, 'absent.txt')]],
    ['no entries', []],
  ])('rejects with %s when aborted before the start', async (_name, entries) => {
    const { calls, hashFile } = recordingHash();

    await expect(
      checkManifest(entries, files(), hashFile, AbortSignal.abort()),
    ).rejects.toMatchObject(aborted);
    expect(calls).toEqual([]);
  });

  it('passes the signal to the hash function as the third argument', async () => {
    const { signal } = new AbortController();
    const received: unknown[][] = [];

    await checkManifest(
      [entry(ABC.sha256, 'a.txt')],
      files(),
      async (...args) => {
        received.push(args);
        return ABC;
      },
      signal,
    );

    expect(received).toHaveLength(1);
    expect(received[0][1]).toBeUndefined();
    expect(received[0][2]).toBe(signal);
  });

  it.each([
    ['the hash function rejects with AbortError', (signal: AbortSignal) => signal.throwIfAborted()],
    [
      'the hash function rejects with another error',
      () => {
        throw new Error('worker stopped');
      },
    ],
    ['the hash function still returns a result', () => {}],
  ])('rejects mid-run and skips later files when %s', async (_name, finish) => {
    for (const abortAt of ['a.txt', 'b.txt']) {
      const controller = new AbortController();
      const calls: string[] = [];
      const hashFile = async (file: File) => {
        calls.push(file.name);
        if (file.name === abortAt) {
          controller.abort();
          finish(controller.signal);
        }
        return ABC;
      };

      await expect(
        checkManifest([...lines, entry(ABC.sha256, 'c.txt')], [...files(), abcFile('c.txt')], hashFile, controller.signal),
      ).rejects.toMatchObject(aborted);
      expect(calls).toEqual(abortAt === 'a.txt' ? ['a.txt'] : ['a.txt', 'b.txt']);
    }
  });

  it('rejects when aborted while the last file is being hashed', async () => {
    const controller = new AbortController();

    await expect(
      checkManifest(
        [entry(ABC.sha256, 'a.txt')],
        files(),
        async () => {
          controller.abort();
          return ABC;
        },
        controller.signal,
      ),
    ).rejects.toMatchObject(aborted);
  });

  it('stops the real hashing code mid-run without reading later files', async () => {
    const controller = new AbortController();
    const [first, second] = files();
    let secondReads = 0;
    Object.defineProperty(first, 'slice', {
      value: (start: number, end: number) => {
        controller.abort();
        return Blob.prototype.slice.call(first, start, end);
      },
    });
    Object.defineProperty(second, 'slice', {
      value: (start: number, end: number) => {
        secondReads++;
        return Blob.prototype.slice.call(second, start, end);
      },
    });

    await expect(
      checkManifest(lines, [first, second], undefined, controller.signal),
    ).rejects.toMatchObject(aborted);
    expect(secondReads).toBe(0);
  });
});
