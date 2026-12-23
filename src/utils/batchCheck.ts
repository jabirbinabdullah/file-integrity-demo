import { computeFileHashes, type HashResult } from './hashUtils';
import type { ManifestEntry } from './manifest';

export interface ManifestItem extends ManifestEntry {
  actualHash?: string;
  status: 'PASS' | 'FAIL' | 'MISSING';
}

/** Compares each manifest entry with the file of the same name. */
export async function checkManifest(
  entries: ManifestEntry[],
  files: File[],
  hashFile: (file: File) => Promise<HashResult> = computeFileHashes
): Promise<ManifestItem[]> {
  const evaluated: ManifestItem[] = [];

  for (const item of entries) {
    const matchingFile = files.find((f) => f.name.toLowerCase() === item.filename.toLowerCase());

    if (!matchingFile) {
      evaluated.push({ ...item, status: 'MISSING' });
      continue;
    }

    try {
      const hashes = await hashFile(matchingFile);
      // Determine which algo to compare based on expected hash length
      let calculated = hashes.sha256;
      if (item.expectedHash.length === 32) calculated = hashes.md5;
      if (item.expectedHash.length === 40) calculated = hashes.sha1;
      if (item.expectedHash.length === 128) calculated = hashes.sha512;

      const match = calculated.toLowerCase() === item.expectedHash.toLowerCase();
      evaluated.push({ ...item, actualHash: calculated, status: match ? 'PASS' : 'FAIL' });
    } catch {
      evaluated.push({ ...item, status: 'FAIL' });
    }
  }

  return evaluated;
}

/**
 * Call the returned function when a run starts. It gives back a check that
 * stays true only until a newer run starts, so late results can be dropped.
 */
export function createLatestGuard(): () => () => boolean {
  let latest = 0;
  return () => {
    const run = ++latest;
    return () => run === latest;
  };
}
