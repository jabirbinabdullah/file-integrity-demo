/// <reference types="node" />
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHUNK_SIZE, hashFileInChunks } from './fileHash';

const MB2 = 2 * 1024 * 1024;

// The period of 251 does not divide the chunk size, so dropped, repeated or
// reordered chunks change the digest.
function pattern(length: number) {
  const data = new Uint8Array(length);
  for (let i = 0; i < length; i++) data[i] = i % 251;
  return data;
}

function nodeDigests(data: Uint8Array) {
  const digest = (algorithm: string) => createHash(algorithm).update(data).digest('hex');
  return { md5: digest('md5'), sha1: digest('sha1'), sha256: digest('sha256'), sha512: digest('sha512') };
}

afterEach(() => vi.restoreAllMocks());

describe('hashFileInChunks: published test vectors', () => {
  // MD5: RFC 1321 appendix A.5.
  it.each([
    ['', 'd41d8cd98f00b204e9800998ecf8427e'],
    ['a', '0cc175b9c0f1b6a831c399e269772661'],
    ['abc', '900150983cd24fb0d6963f7d28e17f72'],
    ['message digest', 'f96b697d7cb7938d525a2f31aaf161d0'],
    ['abcdefghijklmnopqrstuvwxyz', 'c3fcd3d76192e4007dfb496cca67e13b'],
  ])('MD5 of "%s" matches RFC 1321', async (text, md5) => {
    expect((await hashFileInChunks(new Blob([text]))).md5).toBe(md5);
  });

  // SHA: FIPS 180 examples.
  it('SHA digests of "abc" match FIPS 180', async () => {
    expect(await hashFileInChunks(new Blob(['abc']))).toMatchObject({
      sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
      sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      sha512:
        'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a' +
        '2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
    });
  });

  it('SHA digests of one million "a" match FIPS 180', async () => {
    expect(await hashFileInChunks(new Blob(['a'.repeat(1_000_000)]))).toMatchObject({
      sha1: '34aa973cd4c4daa4f61eeb2bdbad27316534016f',
      sha256: 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
      sha512:
        'e718483d0ce769644e2e42c7bc15b4638e1f98b13b2044285632a803afa973eb' +
        'de0ff244877ea60a4cb0432ce577c31beb009c5c2c49aa2e4eadb217ad8cc09b',
    });
  });
});

describe('hashFileInChunks: 2 MB boundary', () => {
  it('uses 2 MB chunks', () => {
    expect(CHUNK_SIZE).toBe(MB2);
  });

  it.each([
    ['0', 0],
    ['1', 1],
    ['2 MB - 1', MB2 - 1],
    ['2 MB', MB2],
    ['2 MB + 1', MB2 + 1],
    ['4 MB - 1', 2 * MB2 - 1],
    ['4 MB', 2 * MB2],
    ['4 MB + 1', 2 * MB2 + 1],
  ])('size %s matches node:crypto', async (_name, size) => {
    const data = pattern(size);
    const progress: number[] = [];
    const result = await hashFileInChunks(new Blob([data]), (p) => progress.push(p));
    expect(result).toEqual(nodeDigests(data));
    // Rises without repeats and ends at 100. An empty file reports nothing.
    expect(progress).toEqual([...new Set(progress)].sort((x, y) => x - y));
    expect(progress.at(-1)).toBe(size === 0 ? undefined : 100);
  });

  it('never reads the whole file and never slices more than 2 MB', async () => {
    const size = 2 * MB2 + 123;
    const file = new File([pattern(size)], 'big.bin');
    const wholeRead = vi.spyOn(file, 'arrayBuffer');
    const wholeStream = vi.spyOn(file, 'stream');
    const slice = vi.spyOn(file, 'slice');
    const reads = vi.spyOn(Blob.prototype, 'arrayBuffer');

    await hashFileInChunks(file);

    expect(wholeRead).not.toHaveBeenCalled();
    expect(wholeStream).not.toHaveBeenCalled();
    const lengths = slice.mock.calls.map(([start = 0, end = size]) => Math.min(end, size) - start);
    expect(lengths).toEqual([MB2, MB2, 123]);
    expect(reads).toHaveBeenCalledTimes(3);
  });
});

describe('hashFileInChunks: failures', () => {
  it('rejects a short read', async () => {
    const file = new Blob([pattern(MB2 + 10)]);
    const original = file.slice.bind(file);
    vi.spyOn(file, 'slice').mockImplementation((start, end) =>
      start === 0 ? original(start, end) : original(start, (start ?? 0) + 9),
    );
    await expect(hashFileInChunks(file)).rejects.toThrow('could not be read completely');
  });

  it('rejects with the read error', async () => {
    const file = new Blob(['abc']);
    const failure = new DOMException('gone', 'NotReadableError');
    const broken = new Blob();
    vi.spyOn(broken, 'arrayBuffer').mockRejectedValue(failure);
    vi.spyOn(file, 'slice').mockReturnValue(broken);
    await expect(hashFileInChunks(file)).rejects.toBe(failure);
  });
});

describe('hashFileInChunks: abort', () => {
  it('rejects with AbortError without reading when already aborted', async () => {
    const file = new Blob(['abc']);
    const slice = vi.spyOn(file, 'slice');
    await expect(hashFileInChunks(file, undefined, AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' });
    expect(slice).not.toHaveBeenCalled();
  });

  it('stops reading when aborted during hashing', async () => {
    const file = new Blob([pattern(3 * MB2)]);
    const slice = vi.spyOn(file, 'slice');
    const run = new AbortController();
    await expect(hashFileInChunks(file, () => run.abort(), run.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(slice).toHaveBeenCalledTimes(1);
  });

  it('rejects when aborted on the last chunk', async () => {
    const run = new AbortController();
    await expect(hashFileInChunks(new Blob(['abc']), () => run.abort(), run.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});
