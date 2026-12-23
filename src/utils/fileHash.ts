import { createMD5, createSHA1, createSHA256, createSHA512 } from 'hash-wasm';
import type { HashResult } from './hashUtils';

export const CHUNK_SIZE = 2 * 1024 * 1024;

/**
 * Hashes a file one chunk at a time, so only one chunk is held at once.
 * Runs inside the hash worker (and directly in tests, where there is no Worker).
 */
export async function hashFileInChunks(
  file: Blob,
  onProgress?: (percentage: number) => void,
  signal?: AbortSignal
): Promise<HashResult> {
  const hashers = await Promise.all([createMD5(), createSHA1(), createSHA256(), createSHA512()]);
  hashers.forEach((h) => h.init());

  let reported = -1;
  for (let offset = 0; offset < file.size; offset += CHUNK_SIZE) {
    signal?.throwIfAborted();
    const expected = Math.min(CHUNK_SIZE, file.size - offset);
    const chunk = new Uint8Array(await file.slice(offset, offset + CHUNK_SIZE).arrayBuffer());
    // A short read would give a confident but wrong hash.
    if (chunk.length !== expected) throw new Error('The file changed or could not be read completely');

    hashers.forEach((h) => h.update(chunk));

    const percentage = Math.floor(((offset + expected) / file.size) * 100);
    if (percentage !== reported) onProgress?.((reported = percentage));
  }
  signal?.throwIfAborted();

  const [md5, sha1, sha256, sha512] = hashers.map((h) => h.digest('hex'));
  return { md5, sha1, sha256, sha512 };
}
