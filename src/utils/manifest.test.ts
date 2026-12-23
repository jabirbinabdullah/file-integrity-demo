import { describe, expect, it } from 'vitest';
import { findSpacedNames, findSkippedLines, parseManifest } from './manifest';

// Published SHA-256 digests of "abc" (FIPS 180 example) and of zero bytes.
const ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const EMPTY = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

describe('parseManifest', () => {
  it('parses normal sha256sum lines in order', () => {
    expect(parseManifest(`${ABC}  abc.txt\n${EMPTY}  empty.bin\n`)).toEqual([
      { expectedHash: ABC, filename: 'abc.txt' },
      { expectedHash: EMPTY, filename: 'empty.bin' },
    ]);
  });

  it('removes the binary-mode "*" marker', () => {
    expect(parseManifest(`${ABC} *abc.bin`)).toEqual([{ expectedHash: ABC, filename: 'abc.bin' }]);
  });

  it('keeps a "*" that is not at the start of the name', () => {
    expect(parseManifest(`${ABC}  a*b.txt`)[0].filename).toBe('a*b.txt');
  });

  it('skips comments and blank lines', () => {
    const text = `# header\n\n   \n  # indented comment\n${ABC}  abc.txt\n\n`;
    expect(parseManifest(text)).toEqual([{ expectedHash: ABC, filename: 'abc.txt' }]);
  });

  it('handles CRLF line endings', () => {
    expect(parseManifest(`${ABC}  abc.txt\r\n\r\n${EMPTY}  empty.bin\r\n`)).toEqual([
      { expectedHash: ABC, filename: 'abc.txt' },
      { expectedHash: EMPTY, filename: 'empty.bin' },
    ]);
  });

  it('keeps single spaces inside a file name', () => {
    expect(parseManifest(`${ABC}  laporan akhir kasus.pdf`)[0].filename).toBe(
      'laporan akhir kasus.pdf',
    );
  });

  it('lowercases the hash but not the file name', () => {
    expect(parseManifest(`${ABC.toUpperCase()}  Bukti.IMG`)).toEqual([
      { expectedHash: ABC, filename: 'Bukti.IMG' },
    ]);
  });

  it('skips lines without a file name', () => {
    expect(parseManifest(`${ABC}\n${EMPTY}   \n`)).toEqual([]);
  });

  it('returns an empty list for empty input', () => {
    expect(parseManifest('')).toEqual([]);
  });
});

describe('parseManifest file names', () => {
  const nameOf = (line: string) => parseManifest(line)[0]?.filename;

  it.each([
    ['text mode (two spaces)', `${ABC}  lap  akhir   v2.pdf`],
    ['binary mode (space and "*")', `${ABC} *lap  akhir   v2.pdf`],
    ['one space', `${ABC} lap  akhir   v2.pdf`],
    ['a tab', `${ABC}\tlap  akhir   v2.pdf`],
  ])('keeps repeated spaces inside the name: %s', (_name, line) => {
    expect(nameOf(line)).toBe('lap  akhir   v2.pdf');
  });

  it('keeps a space that belongs to the start of the name', () => {
    expect(nameOf(`${ABC}   bukti.txt`)).toBe(' bukti.txt');
    expect(nameOf(`${ABC} * bukti.txt`)).toBe(' bukti.txt');
  });

  it('treats "*" after the two text-mode spaces as part of the name', () => {
    expect(nameOf(`${ABC}  *bintang.txt`)).toBe('*bintang.txt');
  });

  it('removes only the first "*" in binary mode', () => {
    expect(nameOf(`${ABC} **bintang.txt`)).toBe('*bintang.txt');
  });

  it('reads "__proto__" as a file name', () => {
    expect(nameOf(`${ABC}  __proto__`)).toBe('__proto__');
  });
});

describe('findSkippedLines', () => {
  it('returns nothing for empty input, comments, blanks and valid entries', () => {
    expect(findSkippedLines('')).toEqual([]);
    expect(findSkippedLines(`# header\n\n   \n  # note\n${ABC}  a.txt\n${EMPTY} *b.bin\n`)).toEqual(
      [],
    );
  });

  it('numbers unreadable lines from 1, counting blank and comment lines', () => {
    const text = `# header\n${ABC}\n\n${ABC}  a.txt\nrusak\n${EMPTY}   `;
    expect(findSkippedLines(text)).toEqual([2, 5, 6]);
    expect(parseManifest(text)).toHaveLength(1);
  });

  it('uses the same numbering with CRLF line endings', () => {
    expect(findSkippedLines(`${ABC}  a.txt\r\n${ABC}\r\n`)).toEqual([2]);
  });

  it('reports a hash joined to its name without a separator', () => {
    expect(findSkippedLines(`${ABC}*a.bin`)).toEqual([1]);
  });
});

describe('spaces around filenames', () => {
  it('keeps trailing and extra leading spaces as part of the name and reports them', () => {
    const entries = parseManifest('abc  a.txt \r\nabc   b.txt\r\nabc  c.txt\r');
    expect(entries.map((e) => e.filename)).toEqual(['a.txt ', ' b.txt', 'c.txt']);
    expect(findSpacedNames(entries)).toEqual(['a.txt ', ' b.txt']);
  });
});
