export interface ManifestEntry {
  expectedHash: string;
  filename: string;
}

// "<hash> <mode><name>": sha256sum writes a space plus " " (text) or "*" (binary).
// Hand-typed lines with one space or a tab are accepted too.
const ENTRY_LINE = /^(\S+)(?: [ *]|\s\*?)(.*\S.*)$/;

/** Removes indentation and the CR of CRLF only: spaces at the end belong to the filename. */
const cleanLine = (line: string) => line.replace(/^\s+|\r$/g, '');

const isIgnored = (line: string) => !line || line.startsWith('#');

/**
 * Parses a sha256sum-style manifest ("<hash>  <filename>" per line).
 * Blank lines, "#" comments, and lines without a filename are skipped.
 */
export function parseManifest(manifestText: string): ManifestEntry[] {
  const items: ManifestEntry[] = [];

  for (const line of manifestText.split('\n')) {
    const cleaned = cleanLine(line);
    if (isIgnored(cleaned)) continue;

    const match = ENTRY_LINE.exec(cleaned);
    if (match) {
      items.push({ expectedHash: match[1].toLowerCase(), filename: match[2] });
    }
  }
  return items;
}

/** Line numbers (from 1) that are neither blank, a comment, nor a readable entry. */
export function findSkippedLines(manifestText: string): number[] {
  return manifestText.split('\n').flatMap((line, index) => {
    const cleaned = cleanLine(line);
    return isIgnored(cleaned) || ENTRY_LINE.test(cleaned) ? [] : [index + 1];
  });
}

/** Names that start or end with whitespace: legal, but usually a typing mistake. */
export function findSpacedNames(entries: ManifestEntry[]): string[] {
  return entries.map((e) => e.filename).filter((name) => name !== name.trim());
}
