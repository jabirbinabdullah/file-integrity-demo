import { afterEach, describe, expect, it, vi } from 'vitest';
import { compareBytes, DIFF_CHUNK } from './byteDiff';
import { toHexRows } from './fileSignature';

afterEach(() => vi.restoreAllMocks());

const SAME = { count: 0, first: null, last: null };

/** Two equal-sized blobs of zeros; the second has a 1 at each given offset. */
function changed(size: number, offsets: number[]): [Blob, Blob] {
  const data = new Uint8Array(size);
  const other = data.slice();
  offsets.forEach((o) => (other[o] = 1));
  return [new Blob([data]), new Blob([other])];
}

describe('compareBytes: identical and empty', () => {
  it('reports no difference for identical content', async () => {
    expect(await compareBytes(new Blob(['abcdef']), new Blob(['abcdef']), undefined, 4)).toEqual(SAME);
  });

  it('reports no difference for two empty files', async () => {
    expect(await compareBytes(new Blob(), new Blob())).toEqual(SAME);
  });

  it('counts every byte when one file is empty, in either order', async () => {
    const expected = { count: 3, first: 0, last: 2 };
    expect(await compareBytes(new Blob(), new Blob(['abc']))).toEqual(expected);
    expect(await compareBytes(new Blob(['abc']), new Blob())).toEqual(expected);
  });
});

describe('compareBytes: unequal length', () => {
  it('counts the extra bytes of the longer file, in either order', async () => {
    const short = new Blob(['abc']);
    const long = new Blob(['abcdefg']);
    const expected = { count: 4, first: 3, last: 6 };
    expect(await compareBytes(short, long, undefined, 2)).toEqual(expected);
    expect(await compareBytes(long, short, undefined, 2)).toEqual(expected);
  });

  it('adds the tail to differences in the shared part', async () => {
    expect(await compareBytes(new Blob(['aXc']), new Blob(['abcde']))).toEqual({ count: 3, first: 1, last: 4 });
  });
});

describe('compareBytes: chunk boundaries', () => {
  it('uses 2 MB chunks by default', () => {
    expect(DIFF_CHUNK).toBe(2 * 1024 * 1024);
  });

  it.each([1, 3, 4, 5, 12, 100])('reports absolute offsets with chunk size %i', async (chunkSize) => {
    const [a, b] = changed(12, [3, 4, 11]);
    expect(await compareBytes(a, b, undefined, chunkSize)).toEqual({ count: 3, first: 3, last: 11 });
  });

  it('finds differences on both sides of the default boundary', async () => {
    const [a, b] = changed(2 * DIFF_CHUNK + 1, [DIFF_CHUNK - 1, DIFF_CHUNK, 2 * DIFF_CHUNK]);
    expect(await compareBytes(a, b)).toEqual({ count: 3, first: DIFF_CHUNK - 1, last: 2 * DIFF_CHUNK });
  });

  it('never slices more than one chunk and never past the shared length', async () => {
    const [a] = changed(10, []);
    const b = new Blob([new Uint8Array(15)]);
    const slices = [vi.spyOn(a, 'slice'), vi.spyOn(b, 'slice')];
    await compareBytes(a, b, undefined, 4);
    for (const slice of slices) expect(slice.mock.calls).toEqual([[0, 4], [4, 8], [8, 10]]);
  });
});

describe('compareBytes: failures', () => {
  it.each([0, 1])('rejects a short read of file %i', async (which) => {
    const files = [new Blob(['abcdef']), new Blob(['abcdef'])] as const;
    vi.spyOn(files[which], 'slice').mockReturnValue(new Blob(['a']));
    await expect(compareBytes(files[0], files[1])).rejects.toThrow('could not be read completely');
  });

  it('rejects without reading when already aborted', async () => {
    const a = new Blob(['abc']);
    const slice = vi.spyOn(a, 'slice');
    await expect(compareBytes(a, new Blob(['abc']), AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' });
    expect(slice).not.toHaveBeenCalled();
  });

  it('rejects when already aborted and there is nothing shared to read', async () => {
    await expect(compareBytes(new Blob(), new Blob(['abc']), AbortSignal.abort())).rejects.toMatchObject({
      name: 'AbortError',
    });
  });

  // Aborts while the given chunk is being read.
  it.each([
    ['first', 1],
    ['last', 3],
  ])('stops when aborted during the %s chunk', async (_name, chunk) => {
    const [a, b] = changed(12, [0]);
    const run = new AbortController();
    const original = a.slice.bind(a);
    const slice = vi.spyOn(a, 'slice').mockImplementation((start, end) => {
      if (slice.mock.calls.length === chunk) run.abort();
      return original(start, end);
    });
    await expect(compareBytes(a, b, run.signal, 4)).rejects.toMatchObject({ name: 'AbortError' });
    expect(slice).toHaveBeenCalledTimes(chunk);
  });
});

describe('toHexRows: baseOffset', () => {
  it('adds the base offset to each row and leaves the bytes alone', () => {
    const data = Uint8Array.from({ length: 20 }, () => 0x41);
    const shifted = toHexRows(data, 0xc0);
    expect(shifted.map((r) => r.offset)).toEqual(['000000c0', '000000d0']);
    expect(shifted.map(({ hex, ascii }) => ({ hex, ascii }))).toEqual(
      toHexRows(data).map(({ hex, ascii }) => ({ hex, ascii })),
    );
  });

  it('starts at zero by default', () => {
    expect(toHexRows(new Uint8Array(1))[0].offset).toBe('00000000');
  });
});
