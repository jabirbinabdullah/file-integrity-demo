export interface ManifestEntry {
  expectedHash: string;
  filename: string;
}

/**
 * Parses a sha256sum-style manifest ("<hash>  <filename>" per line).
 * Blank lines, "#" comments, and lines without a filename are skipped.
 */
export function parseManifest(manifestText: string): ManifestEntry[] {
  const lines = manifestText.split('\n');
  const items: ManifestEntry[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const parts = trimmed.split(/\s+/);
    if (parts.length >= 2) {
      const hash = parts[0];
      const name = parts.slice(1).join(' ').replace(/^\*/, '');
      items.push({ expectedHash: hash.toLowerCase(), filename: name });
    }
  }
  return items;
}
