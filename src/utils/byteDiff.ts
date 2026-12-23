export const DIFF_CHUNK = 2 * 1024 * 1024;

export interface ByteDiff {
  /** Positions that differ, including those only the longer file has. */
  count: number;
  /** Offset of the first and last difference, or null when the files are identical. */
  first: number | null;
  last: number | null;
}

/** Compares two files byte by byte, one chunk at a time. */
export async function compareBytes(a: Blob, b: Blob, signal?: AbortSignal, chunkSize = DIFF_CHUNK): Promise<ByteDiff> {
  const shared = Math.min(a.size, b.size);
  let count = 0;
  let first: number | null = null;
  let last: number | null = null;

  for (let start = 0; start < shared; start += chunkSize) {
    signal?.throwIfAborted();
    const end = Math.min(start + chunkSize, shared);
    const [left, right] = await Promise.all([a, b].map(async (f) => new Uint8Array(await f.slice(start, end).arrayBuffer())));
    if (left.length !== end - start || right.length !== end - start) {
      throw new Error('A file changed or could not be read completely');
    }
    for (let i = 0; i < left.length; i++) {
      if (left[i] === right[i]) continue;
      count++;
      first ??= start + i;
      last = start + i;
    }
  }
  signal?.throwIfAborted();

  const longer = Math.max(a.size, b.size);
  if (longer > shared) {
    count += longer - shared;
    first ??= shared;
    last = longer - 1;
  }
  return { count, first, last };
}
