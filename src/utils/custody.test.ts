import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  MAX_EVENTS,
  MAX_EVIDENCE_BYTES,
  MAX_REPORT_BYTES,
  appendEvent,
  currentHolder,
  parseReport,
  reportSha256,
  reviewReport,
  serializeReport,
  startReport,
  tidy,
  isFilled,
  type CustodyEvent,
  type CustodyReport,
} from './custody';
import { exportPublicKey, generateSigningKeys, signFile, verifyFile } from './signing';

// Published SHA-256 digests of "abc" (FIPS 180 example) and of zero bytes.
const ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const EMPTY = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

const acquisition: CustodyEvent = { type: 'acquisition', at: '2026-01-05T02:10:00.000Z', officer: 'Ana', note: '' };
const handover: CustodyEvent = { type: 'handover', at: '2026-01-05T03:00:00.000Z', from: 'Ana', to: 'Budi', note: 'sealed' };
const verification: CustodyEvent = {
  type: 'verification',
  at: '2026-01-05T04:00:00.000Z',
  officer: 'Budi',
  size: 3,
  sha256: ABC,
  note: '',
};

const report = (events: CustodyEvent[] = [acquisition, handover, verification]): CustodyReport => ({
  format: 'custody-simulation',
  version: 1,
  caseId: 'KASUS-001',
  previousReportSha256: null,
  evidence: { name: 'bukti.txt', size: 3, sha256: ABC },
  events,
});

const utf8 = (text: string) => new TextEncoder().encode(text);
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const good = () => text(serializeReport(report()));
/** Parses a report whose JSON was edited, keeping the layout the app writes. */
const edited = (change: (value: any) => void) => {
  const value = JSON.parse(good());
  change(value);
  return () => parseReport(utf8(JSON.stringify(value, null, 2) + '\n'));
};

describe('serializeReport and parseReport', () => {
  it('writes a fixed layout', () => {
    expect(text(serializeReport(report([acquisition])))).toBe(`{
  "format": "custody-simulation",
  "version": 1,
  "caseId": "KASUS-001",
  "previousReportSha256": null,
  "evidence": {
    "name": "bukti.txt",
    "size": 3,
    "sha256": "${ABC}"
  },
  "events": [
    {
      "type": "acquisition",
      "at": "2026-01-05T02:10:00.000Z",
      "officer": "Ana",
      "note": ""
    }
  ]
}
`);
  });

  // Saved files are only read back if this order never changes.
  it('writes handover and verification entries in a fixed layout', () => {
    expect(text(serializeReport(report()))).toContain(`    {
      "type": "handover",
      "at": "2026-01-05T03:00:00.000Z",
      "from": "Ana",
      "to": "Budi",
      "note": "sealed"
    },
    {
      "type": "verification",
      "at": "2026-01-05T04:00:00.000Z",
      "officer": "Budi",
      "size": 3,
      "sha256": "${ABC}",
      "note": ""
    }
  ]
}
`);
  });

  it('keeps the limits of 1 MiB and 200 entries', () => {
    expect(MAX_REPORT_BYTES).toBe(1_048_576);
    expect(MAX_EVENTS).toBe(200);
  });

  it('writes the same bytes whatever order the fields were built in', () => {
    const shuffled = { ...report(), events: [{ note: '', officer: 'Ana', at: acquisition.at, type: 'acquisition' as const }] };
    expect(serializeReport(shuffled)).toEqual(serializeReport(report([acquisition])));
  });

  it('gives back the same report and the same bytes', () => {
    const bytes = serializeReport(report());
    expect(parseReport(bytes)).toEqual(report());
    expect(serializeReport(parseReport(bytes))).toEqual(bytes);
  });

  it('keeps non-ASCII and hidden characters in names', () => {
    const named = { ...report(), evidence: { name: 'résumé \u202Efdp.exe', size: 3, sha256: ABC } };
    expect(parseReport(serializeReport(named)).evidence.name).toBe(named.evidence.name);
  });

  it('can read back the largest report it can write', () => {
    const wide = '\u0001';
    const person = 'a' + wide.repeat(99);
    const big: CustodyEvent = { type: 'handover', at: handover.at, from: person, to: person, note: wide.repeat(500) };
    const largest: CustodyReport = {
      ...report([{ ...acquisition, officer: person, note: wide.repeat(500) }, ...Array(MAX_EVENTS - 1).fill(big)]),
      caseId: person,
      previousReportSha256: EMPTY,
      evidence: { name: wide.repeat(255), size: Number.MAX_SAFE_INTEGER, sha256: ABC },
    };
    const bytes = serializeReport(largest);
    expect(bytes.length).toBeLessThanOrEqual(MAX_REPORT_BYTES);
    expect(parseReport(bytes).events).toHaveLength(MAX_EVENTS);
  });

  it('refuses to write what it would not read', () => {
    expect(() => serializeReport({ ...report(), caseId: '' })).toThrow(/caseId/);
    expect(() => serializeReport(report(Array(MAX_EVENTS + 1).fill(acquisition)))).toThrow(/events/);
  });
});

describe('parseReport rejects', () => {
  it('a file over 1 MiB', () => {
    expect(() => parseReport(new Uint8Array(MAX_REPORT_BYTES + 1))).toThrow(/1 MiB/);
  });

  it('bytes that are not UTF-8', () => {
    expect(() => parseReport(new Uint8Array([0x7b, 0xff, 0x7d]))).toThrow(/UTF-8/);
  });

  it.each([
    ['a byte order mark', () => '\uFEFF' + good()],
    ['text that is not JSON', () => 'hello'],
  ])('%s', (_, make) => {
    expect(() => parseReport(utf8(make()))).toThrow(/JSON/);
  });

  it.each([
    ['CRLF line ends', () => good().replace(/\n/g, '\r\n')],
    ['other indentation', () => JSON.stringify(report())],
    ['a missing last newline', () => good().slice(0, -1)],
    ['a repeated key', () => good().replace('"caseId": "KASUS-001",', '"caseId": "OTHER",\n  "caseId": "KASUS-001",')],
    ['-0 as a size', () => good().replace('"size": 3', '"size": -0')],
    ['an exponent', () => good().replace('"size": 3', '"size": 3e0')],
  ])('%s, as a layout the app does not write', (_, make) => {
    expect(() => parseReport(utf8(make()))).toThrow(/layout/);
  });

  it.each([null, [], 1, 'x'])('a top level of %j', (value) => {
    expect(() => parseReport(utf8(JSON.stringify(value)))).toThrow(/report/);
  });

  it.each<[string, (v: any) => void, RegExp]>([
    ['an unknown field', (v) => (v.extra = 1), /report/],
    ['a missing field', (v) => delete v.caseId, /report/],
    ['another format', (v) => (v.format = 'other'), /format/],
    ['another version', (v) => (v.version = 2), /version/],
    ['a number as case ID', (v) => (v.caseId = 1), /caseId/],
    ['a blank case ID', (v) => (v.caseId = '  '), /caseId/],
    ['a long case ID', (v) => (v.caseId = 'x'.repeat(101)), /caseId/],
    ['a bad previous hash', (v) => (v.previousReportSha256 = 'abc'), /previousReportSha256/],
    ['evidence that is not an object', (v) => (v.evidence = []), /evidence/],
    ['an empty file name', (v) => (v.evidence.name = ''), /evidence\.name/],
    ['a long file name', (v) => (v.evidence.name = 'x'.repeat(256)), /evidence\.name/],
    ['a negative size', (v) => (v.evidence.size = -1), /evidence\.size/],
    ['a fractional size', (v) => (v.evidence.size = 1.5), /evidence\.size/],
    ['an unsafe size', (v) => (v.evidence.size = 2 ** 53), /evidence\.size/],
    ['an uppercase hash', (v) => (v.evidence.sha256 = ABC.toUpperCase()), /evidence\.sha256/],
    ['events that are not a list', (v) => (v.events = {}), /events/],
    ['no events', (v) => (v.events = []), /events/],
    ['too many events', (v) => (v.events = Array(MAX_EVENTS + 1).fill(v.events[0])), /events/],
    ['a first entry that is not an acquisition', (v) => v.events.shift(), /entry 1/],
    ['a second acquisition', (v) => v.events.push(v.events[0]), /entry 4/],
    ['an unknown entry type', (v) => (v.events[1].type = 'toString'), /entry 2/],
    ['an unknown entry field', (v) => (v.events[1].officer = 'x'), /entry 2/],
    ['a time without milliseconds', (v) => (v.events[0].at = '2026-01-05T02:10:00Z'), /entry 1: at /],
    ['a time that does not exist', (v) => (v.events[0].at = '2026-02-30T02:10:00.000Z'), /entry 1: at /],
    ['a month that does not exist', (v) => (v.events[0].at = '2026-13-01T02:10:00.000Z'), /entry 1: at /],
    ['a blank officer', (v) => (v.events[0].officer = ''), /entry 1: officer /],
    ['a blank receiver', (v) => (v.events[1].to = ' '), /entry 2: to /],
    ['a case ID that cannot be seen', (v) => (v.caseId = '\u200B\u3164'), /caseId/],
    ['an officer who cannot be seen', (v) => (v.events[0].officer = '\u0000\u202E \u2800'), /entry 1: officer /],
    ['a long note', (v) => (v.events[1].note = 'x'.repeat(501)), /entry 2: note /],
    ['a lone surrogate', (v) => (v.events[1].note = 'a\uD800b'), /entry 2: note /],
    ['a long officer name', (v) => (v.events[0].officer = 'x'.repeat(101)), /entry 1: officer /],
    ['a blank giver', (v) => (v.events[1].from = ' '), /entry 2: from /],
    ['a long giver name', (v) => (v.events[1].from = 'x'.repeat(101)), /entry 2: from /],
    ['a long receiver name', (v) => (v.events[1].to = 'x'.repeat(101)), /entry 2: to /],
    ['a long acquisition note', (v) => (v.events[0].note = 'x'.repeat(501)), /entry 1: note/],
    ['a bad time on a handover', (v) => (v.events[1].at = 'yesterday'), /entry 2: at/],
    ['a bad time on a verification', (v) => (v.events[2].at = 'yesterday'), /entry 3: at/],
    ['a blank verifying officer', (v) => (v.events[2].officer = ' '), /entry 3: officer/],
    ['a negative observed size', (v) => (v.events[2].size = -1), /entry 3: size/],
    ['an uppercase observed hash', (v) => (v.events[2].sha256 = ABC.toUpperCase()), /entry 3: sha256/],
    ['a long verification note', (v) => (v.events[2].note = 'x'.repeat(501)), /entry 3: note/],
  ])('%s', (_, change, message) => {
    expect(edited(change)).toThrow(message);
  });

  it('a "__proto__" key', () => {
    const json = good().replace('"version": 1,', '"version": 1,\n  "__proto__": {"polluted": true},');
    expect(() => parseReport(utf8(json))).toThrow(/report/);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });
});

describe('currentHolder', () => {
  it('is the acquiring officer, then each receiver', () => {
    expect(currentHolder(report([acquisition]))).toBe('Ana');
    expect(currentHolder(report())).toBe('Budi');
    expect(currentHolder(report([acquisition, { ...verification, officer: 'Cici' }]))).toBe('Ana');
    expect(currentHolder(report([acquisition, handover, { ...handover, from: 'Budi', to: 'Dewi' }]))).toBe('Dewi');
  });
});

describe('reviewReport', () => {
  it('has nothing to say about a consistent report', () => {
    expect(reviewReport(report())).toEqual([]);
  });

  it('accepts a chain of handovers and entries made at the same time', () => {
    const second: CustodyEvent = { ...handover, from: 'Budi', to: 'Dewi' };
    expect(reviewReport(report([acquisition, handover, second]))).toEqual([]);
  });

  it('points out every problem, not only the first', () => {
    const early = '2026-01-04T00:00:00.000Z';
    const events: CustodyEvent[] = [
      acquisition,
      { ...handover, from: 'Cici', at: early },
      { ...verification, sha256: EMPTY },
      { ...handover, from: 'Ana', at: '2026-01-05T05:00:00.000Z' },
    ];
    expect(reviewReport(report(events))).toEqual([
      expect.stringMatching(/^Entry 2: .*earlier/),
      expect.stringMatching(/^Entry 2: .*holder/),
      expect.stringMatching(/^Entry 3: .*differs/),
      expect.stringMatching(/^Entry 4: .*holder/),
    ]);
  });

  it('points out a different hash', () => {
    expect(reviewReport(report([acquisition, { ...verification, sha256: EMPTY }]))).toEqual([
      expect.stringMatching(/^Entry 2: .*differs/),
    ]);
  });

  it('points out a different size', () => {
    expect(reviewReport(report([acquisition, { ...verification, size: 4 }]))).toEqual([
      expect.stringMatching(/^Entry 2: .*differs/),
    ]);
  });

  it('points out time going backwards', () => {
    expect(reviewReport(report([acquisition, { ...handover, at: '2026-01-04T00:00:00.000Z' }]))).toEqual([
      expect.stringMatching(/^Entry 2: .*earlier/),
    ]);
  });

  it('points out a handover by someone who was not holding the item', () => {
    expect(reviewReport(report([acquisition, { ...handover, from: 'Cici' }]))).toEqual([
      expect.stringMatching(/^Entry 2: .*holder/),
    ]);
  });
});

describe('appendEvent', () => {
  it('adds an entry without changing the original', () => {
    const before = report([acquisition]);
    expect(appendEvent(before, handover, null).events).toEqual([acquisition, handover]);
    expect(before.events).toHaveLength(1);
  });

  it('records the hash of the last report file that was imported or downloaded', () => {
    const next = appendEvent(report([acquisition]), handover, EMPTY);
    expect(next.previousReportSha256).toBe(EMPTY);
    expect(appendEvent(next, verification, null).previousReportSha256).toBe(EMPTY);
  });

  it('refuses an entry that would make the report invalid', () => {
    expect(() => appendEvent(report(Array(1).fill(acquisition)), acquisition, null)).toThrow(/entry 2/);
  });
});

describe('reportSha256', () => {
  it('matches a published SHA-256', async () => {
    expect(await reportSha256(utf8('abc'))).toBe(ABC);
  });
});

describe('MAX_EVIDENCE_BYTES', () => {
  it('is the 200 MB the form announces', () => {
    expect(MAX_EVIDENCE_BYTES).toBe(209_715_200);
  });
});

describe('tidy', () => {
  it('trims and uses one Unicode form, so the same name compares equal', () => {
    expect(tidy('  Jose\u0301 ')).toBe('Jos\u00e9');
  });
});

describe('startReport', () => {
  it('makes a report with the acquisition as its only entry', () => {
    const made = startReport('KASUS-001', { name: 'bukti.txt', size: 3, sha256: ABC }, 'Ana', '', acquisition.at);
    expect(made).toEqual(report([acquisition]));
  });

  it('keeps the note typed at acquisition', () => {
    const made = startReport('KASUS-001', report().evidence, 'Ana', 'sealed bag', acquisition.at);
    expect(made.events[0].note).toBe('sealed bag');
  });

  it('refuses a missing officer', () => {
    expect(() => startReport('KASUS-001', report().evidence, ' ', '', acquisition.at)).toThrow(/entry 1: officer /);
  });
});

describe('reviewReport and the clock', () => {
  it('points out a time after the current time of this computer', () => {
    expect(reviewReport(report([acquisition]), new Date('2026-01-05T02:00:00.000Z'))).toEqual([
      expect.stringMatching(/^Entry 1: .*later than/),
    ]);
  });

  // The app passes no time, so the default must be the real clock.
  it('uses the current time when none is given', () => {
    const future = { ...acquisition, at: '9999-01-01T00:00:00.000Z' };
    expect(reviewReport(report([future]))).toEqual([expect.stringMatching(/^Entry 1: .*later than/)]);
  });

  it('accepts a time equal to the current time', () => {
    expect(reviewReport(report([acquisition]), new Date(acquisition.at))).toEqual([]);
  });
});

describe('isFilled', () => {
  it('is false for blank and invisible text, which the report would refuse', () => {
    expect(isFilled('  ')).toBe(false);
    expect(isFilled('\u200B\u3164')).toBe(false);
    expect(isFilled(' Ana ')).toBe(true);
  });
});

// The app keeps the report as one File, then downloads and signs that same object.
describe('a signed report file', () => {
  let dir: string;
  let keys: CryptoKeyPair;
  let file: File;
  let signature: Uint8Array<ArrayBuffer>;
  const path = (name: string) => join(dir, name);
  const openssl = (...args: string[]) => execFileSync('openssl', args, { stdio: 'pipe' });
  const asFile = (bytes: Uint8Array<ArrayBuffer>) => new File([bytes], 'custody-report-3.json');
  const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

  /** What openssl says about these bytes and the signature of the original file. */
  const opensslVerify = (bytes: Uint8Array): string => {
    writeFileSync(path('report.json'), bytes);
    try {
      return openssl(
        'dgst', '-sha256', '-sigopt', 'rsa_padding_mode:pss', '-sigopt', 'rsa_pss_saltlen:32',
        '-verify', path('public.pem'), '-signature', path('report.sig'), path('report.json'),
      ).toString();
    } catch (err) {
      return String((err as { stdout: Buffer }).stdout);
    }
  };

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'custody-'));
    keys = await generateSigningKeys();
    file = asFile(serializeReport(report()));
    signature = await signFile(file, keys.privateKey);
    writeFileSync(path('public.pem'), await exportPublicKey(keys.publicKey));
    writeFileSync(path('report.sig'), signature);
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('is accepted by the app and by openssl, and reads back as the same report', async () => {
    expect(await verifyFile(file, keys.publicKey, signature)).toBe(true);
    expect(opensslVerify(await bytesOf(file))).toContain('Verified OK');
    expect(parseReport(await bytesOf(file))).toEqual(report());
  });

  it('is refused by both after one byte changes, although it still reads as a report', async () => {
    const bytes = await bytesOf(file);
    const at = text(bytes).indexOf('Budi') + 3; // all ASCII, so the text index is the byte index
    bytes[at] = 'j'.charCodeAt(0);
    expect(parseReport(bytes).events[1]).toMatchObject({ to: 'Budj' });
    expect(await verifyFile(asFile(bytes), keys.publicKey, signature)).toBe(false);
    expect(opensslVerify(bytes)).toContain('Verification failure');
  });

  it('is refused after only the spacing changes, so it must not be rewritten before checking', async () => {
    const bytes = utf8(JSON.stringify(report()));
    expect(await verifyFile(asFile(bytes), keys.publicKey, signature)).toBe(false);
    expect(opensslVerify(bytes)).toContain('Verification failure');
    expect(() => parseReport(bytes)).toThrow('layout');
  });

  it('stays valid after a newer report exists, which the old signature does not cover', async () => {
    const hash = await reportSha256(await bytesOf(file));
    const newer = serializeReport(appendEvent(report(), { ...handover, from: 'Budi', to: 'Cici' }, hash));
    expect(await verifyFile(file, keys.publicKey, signature)).toBe(true);
    expect(await verifyFile(asFile(newer), keys.publicKey, signature)).toBe(false);
    writeFileSync(path('old.json'), await bytesOf(file));
    const digest = openssl('dgst', '-sha256', '-r', path('old.json')).toString().split(' ')[0];
    expect(parseReport(newer).previousReportSha256).toBe(digest);
  });
});
