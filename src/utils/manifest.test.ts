import { describe, expect, it } from 'vitest';
import { parseManifest } from './manifest';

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
