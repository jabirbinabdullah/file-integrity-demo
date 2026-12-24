/**
 * Identifies a file from its first bytes. A signature is a hint, not proof:
 * only the start of the file is read, and anyone can write these bytes.
 */

export const HEADER_BYTES = 4096;

export interface FileType {
  name: string;
  magic: number[];
  /** Extensions that fit this signature, lowercase, without the dot. */
  extensions: string[];
  /** Short signatures match unrelated files by chance. */
  weak?: boolean;
}

const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));

export const FILE_TYPES: FileType[] = [
  { name: 'PDF document', magic: ascii('%PDF-'), extensions: ['pdf', 'ai'] },
  { name: 'PNG image', magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], extensions: ['png'] },
  { name: 'JPEG image', magic: [0xff, 0xd8, 0xff], extensions: ['jpg', 'jpeg', 'jfif'] },
  { name: 'GIF image', magic: ascii('GIF87a'), extensions: ['gif'] },
  { name: 'GIF image', magic: ascii('GIF89a'), extensions: ['gif'] },
  { name: 'ZIP archive', magic: [0x50, 0x4b, 0x03, 0x04], extensions: ['zip'] },
  { name: 'ZIP archive (empty)', magic: [0x50, 0x4b, 0x05, 0x06], extensions: ['zip'] },
  { name: 'ZIP archive (spanned)', magic: [0x50, 0x4b, 0x07, 0x08], extensions: ['zip'] },
  { name: 'RAR archive', magic: [...ascii('Rar!'), 0x1a, 0x07], extensions: ['rar'] },
  { name: '7-Zip archive', magic: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c], extensions: ['7z'] },
  { name: 'GZIP data', magic: [0x1f, 0x8b], extensions: ['gz', 'tgz'], weak: true },
  { name: 'OLE2 file (old Office, MSI)', magic: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], extensions: ['doc', 'xls', 'ppt', 'msi', 'msg', 'pps'] },
  { name: 'Windows program (MZ)', magic: ascii('MZ'), extensions: ['exe', 'dll', 'sys', 'scr', 'cpl', 'ocx', 'efi'], weak: true },
  { name: 'Linux program (ELF)', magic: [0x7f, ...ascii('ELF')], extensions: ['elf', 'so', 'o', 'ko'] },
];

/** Formats that are ZIP files inside; telling them apart needs the archive's contents. */
const OOXML = ['docx', 'xlsx', 'pptx', 'docm', 'xlsm', 'pptm', 'dotx', 'xltx', 'xlsb', 'ppsx'];
const ZIP_BASED = [...OOXML, 'odt', 'ods', 'odp', 'jar', 'war', 'apk', 'epub', 'whl'];

/** Harmless-looking extensions with no signature here, often used to disguise a file. */
const DECOYS = ['txt', 'csv', 'log', 'md', 'rtf', 'html', 'htm', 'mp3', 'mp4'];

/** Extensions this app can make a claim about. Anything else cannot be compared. */
const KNOWN = [...ZIP_BASED, ...DECOYS, ...FILE_TYPES.flatMap((t) => t.extensions)];

export type Verdict = 'CONSISTENT' | 'MISMATCH' | 'CONTAINER' | 'UNKNOWN';

export interface Inspection {
  extension: string;
  type?: FileType;
  verdict: Verdict;
  explanation: string;
  /** Tricks or pitfalls in the name that the verdict does not cover. */
  warnings: string[];
}

/** Reads only the start of the file. */
export async function readHeader(file: Blob, length = HEADER_BYTES): Promise<Uint8Array> {
  const expected = Math.min(length, file.size);
  const bytes = new Uint8Array(await file.slice(0, expected).arrayBuffer());
  if (bytes.length !== expected) throw new Error('The file changed or could not be read completely');
  return bytes;
}

export function detectType(bytes: Uint8Array): FileType | undefined {
  return FILE_TYPES.find((t) => t.magic.every((byte, i) => bytes[i] === byte));
}

/** The last extension, lowercase. Trailing dots and spaces are ignored, as Windows does. */
export function extensionOf(filename: string): string {
  const name = filename.replace(/[. ]+$/, '');
  if (/\.so(\.\d+)+$/i.test(name)) return 'so'; // Linux library versions, e.g. libc.so.6
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

// Control, zero-width and text-direction characters (U+202E can make "fdp.exe" read as "exe.pdf").
// Also blank look-alikes that can push the real extension out of sight.
export const HIDDEN = /[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\u2800\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/gu;

/** Makes hidden characters visible, for showing a filename safely. */
export function visibleName(filename: string): string {
  return filename.replace(HIDDEN, (c) => `\\u{${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}}`);
}

export function nameWarnings(filename: string): string[] {
  const warnings: string[] = [];
  if (filename.search(HIDDEN) !== -1) {
    warnings.push(`The name has hidden or text-direction characters. Its real form is: ${visibleName(filename)}`);
  }
  if (/[. ]$/.test(filename)) warnings.push('The name ends in a dot or space, which Windows drops.');

  const parts = filename.replace(/[. ]+$/, '').split('.');
  const inner = parts.length > 2 ? parts[parts.length - 2].replace(HIDDEN, '').trim().toLowerCase() : '';
  const last = extensionOf(filename);
  if (last !== 'so' && KNOWN.includes(inner)) {
    warnings.push(`Double extension: the real one is .${visibleName(last)}, not .${inner}.`);
  }
  return warnings;
}

export function inspectFile(filename: string, header: Uint8Array): Inspection {
  const extension = extensionOf(filename);
  const type = detectType(header);
  const shown = visibleName(extension);
  const warnings = nameWarnings(filename);
  const result = (verdict: Verdict, explanation: string): Inspection => ({
    extension,
    type,
    verdict,
    explanation: type?.weak ? `${explanation} This signature is only ${type.magic.length} bytes long and can match by chance.` : explanation,
    warnings,
  });

  if (header.length === 0) return result('UNKNOWN', 'The file is empty, so there is nothing to identify.');

  if (!type) {
    const expectsSignature = KNOWN.includes(extension) && !DECOYS.includes(extension);
    return expectsSignature
      ? result('MISMATCH', `The signature expected for .${shown} was not found at the start of the file. Other variants or damaged files can also cause this.`)
      : result('UNKNOWN', 'No known signature. The app cannot tell what this is: it may be text, a format not in the list, or disguised data.');
  }

  if (type.name.startsWith('OLE2') && OOXML.includes(extension)) {
    return result('MISMATCH', `An OLE2 container, not ZIP. A password-protected .${shown} looks like this; so does an old Office file that was renamed.`);
  }
  // An empty archive cannot hold a document, so only a normal ZIP header counts.
  if (type.name === 'ZIP archive' && ZIP_BASED.includes(extension)) {
    return result('CONTAINER', `A ZIP container, as .${shown} files are. Its contents were not checked.`);
  }
  if (type.extensions.includes(extension)) {
    return result('CONSISTENT', 'The extension fits the signature. This does not prove the file is that type, or that it is safe.');
  }
  if (!extension) {
    return result('UNKNOWN', `The signature is that of a ${type.name}, but there is no extension to compare it with.`);
  }
  if (!KNOWN.includes(extension)) {
    return result('UNKNOWN', `The signature is that of a ${type.name}. .${shown} is not in this app's list, so they could not be compared.`);
  }
  return result('MISMATCH', `The signature is that of a ${type.name}, not of a .${shown} file. Investigate; this alone does not prove intent.`);
}

export interface HexRow {
  offset: string;
  hex: string;
  ascii: string;
}

/** 16 bytes per row. Only printable ASCII is shown as text; every other byte becomes ".". */
export function toHexRows(bytes: Uint8Array, baseOffset = 0): HexRow[] {
  const rows: HexRow[] = [];
  for (let start = 0; start < bytes.length; start += 16) {
    const row = Array.from(bytes.subarray(start, start + 16));
    rows.push({
      offset: (baseOffset + start).toString(16).padStart(8, '0'),
      hex: row.map((b) => b.toString(16).padStart(2, '0')).join(' '),
      ascii: row.map((b) => (b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.')).join(''),
    });
  }
  return rows;
}
