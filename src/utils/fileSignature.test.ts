import { describe, expect, it, vi } from 'vitest';
import {
  HEADER_BYTES,
  detectType,
  extensionOf,
  inspectFile,
  readHeader,
  toHexRows,
} from './fileSignature';

// Magic bytes typed in from the format specifications, on purpose not taken from FILE_TYPES.
const bytes = (hex: string) => Uint8Array.from(hex.trim().split(/\s+/), (h) => Number.parseInt(h, 16));

// label, signature, type name, a fitting extension, length of the part that identifies it
const SIGNATURES: [string, string, string, string, number][] = [
  ['PDF (ISO 32000, "%PDF-")', '25 50 44 46 2D 31 2E 37', 'PDF document', 'pdf', 5],
  ['PNG (RFC 2083)', '89 50 4E 47 0D 0A 1A 0A', 'PNG image', 'png', 8],
  ['JPEG JFIF (SOI + marker)', 'FF D8 FF E0', 'JPEG image', 'jpg', 3],
  ['JPEG Exif', 'FF D8 FF E1', 'JPEG image', 'jpeg', 3],
  ['GIF87a', '47 49 46 38 37 61', 'GIF image', 'gif', 6],
  ['GIF89a', '47 49 46 38 39 61', 'GIF image', 'gif', 6],
  ['ZIP local file header (APPNOTE 4.3.7)', '50 4B 03 04', 'ZIP archive', 'zip', 4],
  ['ZIP end of central directory (4.3.16)', '50 4B 05 06', 'ZIP archive (empty)', 'zip', 4],
  ['ZIP split/spanned (8.5.3)', '50 4B 07 08', 'ZIP archive (spanned)', 'zip', 4],
  ['RAR 4', '52 61 72 21 1A 07 00', 'RAR archive', 'rar', 6],
  ['RAR 5', '52 61 72 21 1A 07 01 00', 'RAR archive', 'rar', 6],
  ['7-Zip', '37 7A BC AF 27 1C', '7-Zip archive', '7z', 6],
  ['GZIP (RFC 1952)', '1F 8B 08', 'GZIP data', 'gz', 2],
  ['OLE2 (MS-CFB 2.2)', 'D0 CF 11 E0 A1 B1 1A E1', 'OLE2 file (old Office, MSI)', 'doc', 8],
  ['MZ (PE/COFF)', '4D 5A 90 00', 'Windows program (MZ)', 'exe', 2],
  ['ELF (System V ABI)', '7F 45 4C 46', 'Linux program (ELF)', 'elf', 4],
];

const PDF = bytes('25 50 44 46 2D');
const ZIP = bytes('50 4B 03 04');
const MZ = bytes('4D 5A');
const TEXT = bytes('68 65 6C 6C 6F');
const EMPTY = new Uint8Array(0);

describe.each(SIGNATURES)('signature: %s', (_label, hex, name, extension, needed) => {
  it('is detected and fits its extension', () => {
    expect(detectType(bytes(hex))?.name).toBe(name);
    expect(inspectFile(`sample.${extension}`, bytes(hex)).verdict).toBe('CONSISTENT');
  });

  it('is detected with exactly the identifying bytes', () => {
    expect(detectType(bytes(hex).subarray(0, needed))?.name).toBe(name);
  });

  it('is not detected when truncated at any point', () => {
    for (let length = 0; length < needed; length++) {
      expect(detectType(bytes(hex).subarray(0, length)), `${length} bytes`).toBeUndefined();
    }
  });

  it('is not detected when any identifying byte differs', () => {
    for (let i = 0; i < needed; i++) {
      const changed = bytes(hex);
      changed[i] ^= 0xff;
      expect(detectType(changed), `byte ${i}`).toBeUndefined();
    }
  });

  it('is not detected at offset 1', () => {
    expect(detectType(bytes(`00 ${hex}`))).toBeUndefined();
  });
});

describe('empty and truncated files', () => {
  it.each(['a.pdf', 'a.docx', 'a.txt', 'a'])('reports an empty file as UNKNOWN: %s', (name) => {
    const result = inspectFile(name, EMPTY);
    expect(result.verdict).toBe('UNKNOWN');
    expect(result.type).toBeUndefined();
    expect(result.explanation).toMatch(/empty/);
  });

  it('reports a truncated PNG header as MISMATCH', () => {
    expect(inspectFile('a.png', bytes('89 50 4E 47')).verdict).toBe('MISMATCH');
  });
});

/** A Blob that claims a size without holding any data. */
function fakeBlob(size: number, returned?: number) {
  const slice = vi.fn((start: number, end: number) => ({
    arrayBuffer: async () => new ArrayBuffer(returned ?? end - start),
  }));
  const arrayBuffer = vi.fn();
  const stream = vi.fn();
  return { blob: { size, slice, arrayBuffer, stream } as unknown as Blob, slice, arrayBuffer, stream };
}

describe('readHeader', () => {
  it('reads only the first 4096 bytes of a huge file', async () => {
    const fake = fakeBlob(10 * 1024 ** 3);
    const header = await readHeader(fake.blob);
    expect(HEADER_BYTES).toBe(4096);
    expect(header).toHaveLength(4096);
    expect(fake.slice).toHaveBeenCalledExactlyOnceWith(0, 4096);
    expect(fake.arrayBuffer).not.toHaveBeenCalled();
    expect(fake.stream).not.toHaveBeenCalled();
  });

  it('returns the first bytes of a real Blob', async () => {
    const data = Uint8Array.from({ length: 5000 }, (_, i) => i % 251);
    expect(await readHeader(new Blob([data]))).toEqual(data.slice(0, 4096));
  });

  it.each([0, 3, 4095, 4096])('reads a whole file of %i bytes', async (size) => {
    expect(await readHeader(new Blob([new Uint8Array(size)]))).toHaveLength(size);
  });

  it.each([
    [10000, 4095],
    [10000, 0],
    [8, 7],
  ])('throws on a short read (size %i, got %i)', async (size, returned) => {
    await expect(readHeader(fakeBlob(size, returned).blob)).rejects.toThrow(/could not be read completely/);
  });

  it('passes a read error on', async () => {
    const blob = {
      size: 10,
      slice: () => ({ arrayBuffer: () => Promise.reject(new Error('NotReadableError')) }),
    } as unknown as Blob;
    await expect(readHeader(blob)).rejects.toThrow('NotReadableError');
  });
});

describe('extensionOf', () => {
  it.each([
    ['report.docx', 'docx'],
    ['REPORT.DOCX', 'docx'],
    ['Photo.JpG', 'jpg'],
    ['photo.jpg.exe', 'exe'],
    ['backup.tar.gz', 'gz'],
    ['README', ''],
    ['', ''],
    ['...', ''],
    ['.bashrc', 'bashrc'],
    ['evil.exe.', 'exe'],
    ['evil.exe ', 'exe'],
    ['evil.exe . . ', 'exe'],
    // U+202E: shown on screen as "invoiceexe.pdf"
    ['invoice\u202Efdp.exe', 'exe'],
  ])('%j -> %j', (name, extension) => {
    expect(extensionOf(name)).toBe(extension);
  });
});

describe('inspectFile verdicts', () => {
  it.each(['docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'jar', 'apk', 'epub'])(
    'CONTAINER for a ZIP named .%s',
    (extension) => {
      const result = inspectFile(`a.${extension.toUpperCase()}`, ZIP);
      expect(result.verdict).toBe('CONTAINER');
      expect(result.extension).toBe(extension);
      expect(result.explanation).toMatch(/not checked/);
    },
  );

  it('MISMATCH for a DOCX without a ZIP signature', () => {
    expect(inspectFile('a.docx', TEXT).verdict).toBe('MISMATCH');
    expect(inspectFile('a.docx', PDF).verdict).toBe('MISMATCH');
  });

  it('CONSISTENT ignores case and does not claim proof or safety', () => {
    const result = inspectFile('A.PDF', PDF);
    expect(result.verdict).toBe('CONSISTENT');
    expect(result.explanation).toMatch(/does not prove/);
  });

  it('MISMATCH for a program named as a document', () => {
    const result = inspectFile('invoice.pdf', MZ);
    expect(result.verdict).toBe('MISMATCH');
    expect(result.type?.name).toBe('Windows program (MZ)');
  });

  it('judges a double extension by the last one', () => {
    expect(inspectFile('invoice.exe.pdf', MZ).verdict).toBe('MISMATCH');
    expect(inspectFile('invoice.pdf.exe', PDF).verdict).toBe('MISMATCH');
  });

  it.each(['a.pdf.', 'a.pdf ', 'a.pdf. .'])('still catches a disguised program named %j', (name) => {
    expect(inspectFile(name, MZ).verdict).toBe('MISMATCH');
  });

  it('judges an RTL-override name by its real extension', () => {
    // Shown on screen as "invoiceexe.pdf", but the file is an .exe
    expect(inspectFile('invoice\u202Efdp.exe', PDF).verdict).toBe('MISMATCH');
    // Shown as "annexe.pdf"-like, real extension pdf, program content
    expect(inspectFile('ann\u202Eexe.pdf', MZ).verdict).toBe('MISMATCH');
  });

  it('UNKNOWN for a known signature without an extension', () => {
    const result = inspectFile('program', MZ);
    expect(result.verdict).toBe('UNKNOWN');
    expect(result.type?.name).toBe('Windows program (MZ)');
  });

  it.each(['notes.txt', 'data.xyz', 'README'])('UNKNOWN for no signature and no expectation: %s', (name) => {
    expect(inspectFile(name, TEXT).verdict).toBe('UNKNOWN');
  });

  it.each(['a.pdf', 'a.png', 'a.exe', 'a.zip', 'a.epub'])('MISMATCH when %s lacks its signature', (name) => {
    expect(inspectFile(name, TEXT).verdict).toBe('MISMATCH');
  });
});

describe('toHexRows', () => {
  it('returns no rows for an empty header', () => {
    expect(toHexRows(EMPTY)).toEqual([]);
  });

  it('shows all 256 byte values', () => {
    const rows = toHexRows(Uint8Array.from({ length: 256 }, (_, i) => i));
    const digits = '0123456789abcdef';
    const text = [
      '................',
      '................',
      ' !"#$%&\'()*+,-./',
      '0123456789:;<=>?',
      '@ABCDEFGHIJKLMNO',
      'PQRSTUVWXYZ[\\]^_',
      '`abcdefghijklmno',
      'pqrstuvwxyz{|}~.',
      ...Array<string>(8).fill('................'),
    ];
    expect(rows).toEqual(
      [...digits].map((high, row) => ({
        offset: `000000${high}0`,
        hex: [...digits].map((low) => high + low).join(' '),
        ascii: text[row],
      })),
    );
  });

  it('keeps a short last row and counts offsets in hex', () => {
    const rows = toHexRows(new Uint8Array(4096 + 1).fill(0x41));
    expect(rows).toHaveLength(257);
    expect(rows[256]).toEqual({ offset: '00001000', hex: '41', ascii: 'A' });
  });

  it('respects the bounds of a subarray view', () => {
    expect(toHexRows(bytes('00 41 42 00').subarray(1, 3))).toEqual([{ offset: '00000000', hex: '41 42', ascii: 'AB' }]);
  });
});

describe('name warnings', () => {
  const mz = new Uint8Array([0x4d, 0x5a, 0, 0]);
  it('warns about direction overrides, double extensions and trailing dots', async () => {
    const { inspectFile, visibleName } = await import('./fileSignature');
    const rtl = inspectFile('invoice\u202Efdp.exe', mz);
    expect(rtl.warnings[0]).toContain('\\u{202E}');
    expect(visibleName('a\u200Eb')).toBe('a\\u{200E}b');
    expect(inspectFile('foto.jpg.exe', mz).warnings).toEqual(['Double extension: the real one is .exe, not .jpg.']);
    expect(inspectFile('a.exe.', mz).warnings).toHaveLength(1);
    expect(inspectFile('setup-1.2.exe', mz).warnings).toEqual([]);
  });

  it('explains weak signatures and encrypted Office files', async () => {
    const { inspectFile } = await import('./fileSignature');
    expect(inspectFile('catatan.txt', mz).explanation).toContain('by chance');
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    expect(inspectFile('rahasia.docx', ole).explanation).toContain('password-protected');
    expect(inspectFile('kosong.docx', new Uint8Array([0x50, 0x4b, 0x05, 0x06])).verdict).toBe('MISMATCH');
  });
});

describe('unlisted extensions and blank look-alikes', () => {
  const mz = new Uint8Array([0x4d, 0x5a, 0, 0]);
  it('does not accuse unlisted extensions but still flags decoys', async () => {
    const { inspectFile } = await import('./fileSignature');
    expect(inspectFile('a.xyz', mz).verdict).toBe('UNKNOWN');
    expect(inspectFile('film.mp4', mz).verdict).toBe('MISMATCH');
    expect(inspectFile('libc.so.6', new Uint8Array([0x7f, 0x45, 0x4c, 0x46]))).toMatchObject({ verdict: 'CONSISTENT', warnings: [] });
    for (const name of ['invoice.pdf\u2800.exe', 'invoice.pdf\u3164.exe', 'a.exe\u00a0']) {
      expect(inspectFile(name, mz).warnings.length).toBeGreaterThan(0);
    }
    const sneaky = inspectFile('a.pdf.\u202Egpj', mz);
    expect(JSON.stringify([sneaky.explanation, sneaky.warnings])).not.toContain('\u202E');
  });
});
