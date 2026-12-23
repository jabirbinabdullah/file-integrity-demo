import { computeFileHashes, type HashResult } from './hashUtils';
import type { ManifestEntry } from './manifest';

export interface ManifestItem extends ManifestEntry {
  actualHash?: string;
  /** ERROR means "could not be checked". It says nothing about the file's content. */
  status: 'PASS' | 'FAIL' | 'MISSING' | 'ERROR';
  error?: string;
  /** Guessed from the length of the expected hash; absent when nothing was compared. */
  algorithm?: 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-512';
}

// Hex digests of MD5, SHA-1, SHA-256 and SHA-512.
const SUPPORTED_HASH = /^(?:[0-9a-f]{32}|[0-9a-f]{40}|[0-9a-f]{64}|[0-9a-f]{128})$/i;

/**
 * Compares each manifest entry with the file of the same name. A file named on
 * several lines is hashed once per run. Aborting rejects; it never produces an
 * ERROR row, because a cancelled check says nothing about the file.
 */
export async function checkManifest(
  entries: ManifestEntry[],
  files: File[],
  hashFile: (file: File, onProgress?: undefined, signal?: AbortSignal) => Promise<HashResult> = computeFileHashes,
  signal?: AbortSignal
): Promise<ManifestItem[]> {
  const evaluated: ManifestItem[] = [];
  const hashed = new Map<File, Promise<HashResult>>();

  for (const item of entries) {
    signal?.throwIfAborted();
    if (!SUPPORTED_HASH.test(item.expectedHash)) {
      evaluated.push({ ...item, status: 'ERROR', error: 'Unsupported hash format (use MD5, SHA-1, SHA-256 or SHA-512)' });
      continue;
    }

    const matchingFile = files.find((f) => f.name === item.filename);

    if (!matchingFile) {
      evaluated.push({ ...item, status: 'MISSING' });
      continue;
    }

    try {
      let pending = hashed.get(matchingFile);
      if (!pending) hashed.set(matchingFile, (pending = hashFile(matchingFile, undefined, signal)));
      const hashes = await pending;
      // Determine which algo to compare based on expected hash length
      let algorithm: ManifestItem['algorithm'] = 'SHA-256';
      let calculated = hashes.sha256;
      if (item.expectedHash.length === 32) [algorithm, calculated] = ['MD5', hashes.md5];
      if (item.expectedHash.length === 40) [algorithm, calculated] = ['SHA-1', hashes.sha1];
      if (item.expectedHash.length === 128) [algorithm, calculated] = ['SHA-512', hashes.sha512];

      const match = calculated.toLowerCase() === item.expectedHash.toLowerCase();
      evaluated.push({ ...item, actualHash: calculated, algorithm, status: match ? 'PASS' : 'FAIL' });
    } catch {
      signal?.throwIfAborted();
      evaluated.push({ ...item, status: 'ERROR', error: 'The file could not be read or hashed' });
    }
  }

  signal?.throwIfAborted();
  return evaluated;
}

/**
 * Adds files by exact name. A later file replaces an earlier one with the same
 * name, and that name is reported so the replacement is never silent.
 */
export function addFiles(current: Map<string, File>, incoming: File[]) {
  const files = new Map(current);
  const replaced: string[] = [];
  for (const file of incoming) {
    if (files.has(file.name)) replaced.push(file.name);
    files.set(file.name, file);
  }
  return { files, replaced };
}

/** Loaded files that no manifest entry names, so they were never checked. */
export function findUnlisted(entries: ManifestEntry[], fileNames: string[]): string[] {
  const listed = new Set(entries.map((e) => e.filename));
  return fileNames.filter((name) => !listed.has(name));
}
