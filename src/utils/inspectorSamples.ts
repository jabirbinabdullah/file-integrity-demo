/**
 * Synthetic case files for lab P2, built in memory. They only imitate the first
 * bytes of real formats: none of them is a working program or archive.
 */

const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const bytes = (text: string) => Array.from(text, (c) => c.charCodeAt(0));

/** "MZ" followed by plain text, so it cannot run. */
const fakeProgram = () => bytes('MZ\0\0This is a harmless classroom sample, not a program.\n');

/** A ZIP local file header with one stored entry name; not a complete archive. */
const zipStart = (entry: string) => [
  0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x00, 0x00, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  entry.length, 0x00, 0x00, 0x00,
  ...bytes(entry),
];

export const SAMPLES: { name: string; content: () => number[] }[] = [
  { name: 'holiday.png', content: () => bytes(atob(PNG_1X1)) },
  { name: 'invoice.pdf', content: fakeProgram },
  { name: 'photo.jpg', content: () => zipStart('ledger.xlsx') },
  { name: 'report.docx', content: () => zipStart('[Content_Types].xml') },
  { name: 'notes.txt', content: () => bytes('Meeting notes: bring the signed forms on Monday.\n') },
  { name: 'memo.txt', content: () => bytes('MZ is the area code for the new office. Please update your contacts.\n') },
  { name: 'statement\u202Efdp.exe', content: fakeProgram },
];

export function sampleFile(index: number): File {
  const { name, content } = SAMPLES[index];
  return new File([new Uint8Array(content())], name);
}
