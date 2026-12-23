import { describe, expect, it } from 'vitest';
import { inspectFile, readHeader, type Verdict } from './fileSignature';
import { SAMPLES, sampleFile } from './inspectorSamples';

// First bytes typed in from the format specifications, not taken from the code under test.
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ZIP = [0x50, 0x4b, 0x03, 0x04];
const MZ = [0x4d, 0x5a];

// case number, filename, verdict, detected type, first bytes
const CASES: [number, string, Verdict, string | undefined, number[]][] = [
  [1, 'holiday.png', 'CONSISTENT', 'PNG image', PNG],
  [2, 'invoice.pdf', 'MISMATCH', 'Windows program (MZ)', MZ],
  [3, 'photo.jpg', 'MISMATCH', 'ZIP archive', ZIP],
  [4, 'report.docx', 'CONTAINER', 'ZIP archive', ZIP],
  [5, 'notes.txt', 'UNKNOWN', undefined, [0x4d, 0x65, 0x65, 0x74]], // "Meet"
  [6, 'memo.txt', 'MISMATCH', 'Windows program (MZ)', MZ],
  [7, 'statement\u202Efdp.exe', 'CONSISTENT', 'Windows program (MZ)', MZ],
];

const run = async (index: number) => {
  const file = sampleFile(index);
  const header = await readHeader(file);
  return { file, header, result: inspectFile(file.name, header) };
};

describe('lab P2 sample files', () => {
  it('has exactly seven cases', () => {
    expect(SAMPLES).toHaveLength(CASES.length);
  });

  it.each(CASES)('case %i (%j) is %s', async (number, name, verdict, type, start) => {
    const { file, header, result } = await run(number - 1);
    expect(file.name).toBe(name);
    expect(header).toHaveLength(file.size);
    expect(Array.from(header.subarray(0, start.length))).toEqual(start);
    expect(result.verdict).toBe(verdict);
    expect(result.type?.name).toBe(type);
  });

  it('warns about the hidden character in case 7 only', async () => {
    for (let i = 0; i < 6; i++) {
      expect((await run(i)).result.warnings, `case ${i + 1}`).toEqual([]);
    }
    const { result } = await run(6);
    expect(result.extension).toBe('exe');
    expect(result.warnings).toEqual([
      'The name has hidden or text-direction characters. Its real form is: statement\\u{202E}fdp.exe',
    ]);
  });

  it('notes that the short MZ signature can match by chance in case 6', async () => {
    expect((await run(5)).result.explanation).toContain('by chance');
  });
});
