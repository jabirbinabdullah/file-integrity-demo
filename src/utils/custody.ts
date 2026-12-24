/**
 * The simulated chain of custody report (lab P5): one JSON file for one item of evidence.
 * Anyone who holds it can edit it. A signature checked with a trusted public key shows whether
 * these bytes changed after signing, not whether the entries are true.
 */
import { HIDDEN } from './fileSignature';
import { bufToHex } from './hashUtils';

/** Checked before reading; MAX_EVENTS entries of the longest text stay below it. */
export const MAX_REPORT_BYTES = 1024 * 1024;
export const MAX_EVENTS = 200;
/** Largest evidence file the form accepts. A report may still state a larger size. */
export const MAX_EVIDENCE_BYTES = 200 * 1024 * 1024;
const MAX_NAME = 255;
const MAX_PERSON = 100;
const MAX_NOTE = 500;

export interface Evidence {
  name: string;
  size: number;
  sha256: string;
}

export type CustodyEvent =
  | { type: 'acquisition'; at: string; officer: string; note: string }
  | { type: 'handover'; at: string; from: string; to: string; note: string }
  | { type: 'verification'; at: string; officer: string; size: number; sha256: string; note: string };

export interface CustodyReport {
  format: 'custody-simulation';
  version: 1;
  caseId: string;
  /** SHA-256 of the report file this one continues. It does not prove that file was left unchanged. */
  previousReportSha256: string | null;
  evidence: Evidence;
  events: CustodyEvent[];
}

/** An object with exactly these keys; anything else, "__proto__" included, is refused. */
function fields(value: unknown, keys: string[], where: string): Record<string, unknown> {
  const found = typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.keys(value) : null;
  if (!found || found.length !== keys.length || !keys.every((key) => found.includes(key))) {
    throw new Error(`The ${where} must have exactly these fields: ${keys.join(', ')}`);
  }
  return value as Record<string, unknown>;
}

function string(value: unknown, max: number, where: string): string {
  // \p{Surrogate} matches only an unpaired one, which cannot be written as UTF-8.
  if (typeof value !== 'string' || value.length > max || /\p{Surrogate}/u.test(value)) {
    throw new Error(`${where} must be text of at most ${max} characters`);
  }
  return value;
}

// trim() keeps zero-width and other blank look-alikes, so they are removed first.
export const isFilled = (text: string) => text.replace(HIDDEN, '').trim() !== '';

function filled(value: unknown, max: number, where: string): string {
  const result = string(value, max, where);
  if (!isFilled(result)) throw new Error(`${where} must not be empty`);
  return result;
}

function size(value: unknown, where: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw new Error(`${where} must be a whole number of bytes`);
  return value as number;
}

function hash(value: unknown, where: string): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{64}$/.test(value)) {
    throw new Error(`${where} must be 64 lowercase hex characters`);
  }
  return value;
}

/** UTC as written by Date.toISOString, for a date that exists. */
function time(value: unknown, where: string): string {
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime()) && date.toISOString() === value) return value;
  }
  throw new Error(`${where} must be a UTC time such as 2026-01-05T02:10:00.000Z`);
}

/** Builds each entry field by field, so the order of keys is always the same. */
function event(value: unknown, index: number): CustodyEvent {
  const where = `entry ${index + 1}`;
  const type = (value as { type?: unknown } | null)?.type;
  if ((type === 'acquisition') !== (index === 0)) {
    throw new Error(`Only ${index === 0 ? 'an acquisition can be' : 'entry 1 can be an acquisition, not'} ${where}`);
  }
  const person = (v: unknown, key: string) => filled(v, MAX_PERSON, `${where}: ${key}`);
  const note = (v: unknown) => string(v, MAX_NOTE, `${where}: note`);
  const at = (v: unknown) => time(v, `${where}: at`);

  switch (type) {
    case 'acquisition': {
      const e = fields(value, ['type', 'at', 'officer', 'note'], where);
      return { type, at: at(e.at), officer: person(e.officer, 'officer'), note: note(e.note) };
    }
    case 'handover': {
      const e = fields(value, ['type', 'at', 'from', 'to', 'note'], where);
      return { type, at: at(e.at), from: person(e.from, 'from'), to: person(e.to, 'to'), note: note(e.note) };
    }
    case 'verification': {
      const e = fields(value, ['type', 'at', 'officer', 'size', 'sha256', 'note'], where);
      return {
        type,
        at: at(e.at),
        officer: person(e.officer, 'officer'),
        size: size(e.size, `${where}: size`),
        sha256: hash(e.sha256, `${where}: sha256`),
        note: note(e.note),
      };
    }
    default:
      throw new Error(`Unknown type of ${where}`);
  }
}

/** A clean copy of a valid report; throws for anything else. */
function validate(value: unknown): CustodyReport {
  const r = fields(value, ['format', 'version', 'caseId', 'previousReportSha256', 'evidence', 'events'], 'report');
  if (r.format !== 'custody-simulation') throw new Error('Unknown format: this is not a custody report');
  if (r.version !== 1) throw new Error('Only version 1 of the report format is supported');
  const evidence = fields(r.evidence, ['name', 'size', 'sha256'], 'evidence');
  if (!Array.isArray(r.events) || r.events.length < 1 || r.events.length > MAX_EVENTS) {
    throw new Error(`events must be a list of 1 to ${MAX_EVENTS} entries`);
  }
  const name = string(evidence.name, MAX_NAME, 'evidence.name');
  if (!name) throw new Error('evidence.name must not be empty');

  return {
    format: r.format,
    version: r.version,
    caseId: filled(r.caseId, MAX_PERSON, 'caseId'),
    previousReportSha256: r.previousReportSha256 === null ? null : hash(r.previousReportSha256, 'previousReportSha256'),
    evidence: { name, size: size(evidence.size, 'evidence.size'), sha256: hash(evidence.sha256, 'evidence.sha256') },
    events: r.events.map(event),
  };
}

const layout = (report: CustodyReport) => JSON.stringify(report, null, 2) + '\n';

/** For names typed into the form, so the same name typed twice compares equal. */
export const tidy = (text: string) => text.normalize('NFC').trim();

export function startReport(caseId: string, evidence: Evidence, officer: string, note: string, at: string): CustodyReport {
  return validate({
    format: 'custody-simulation',
    version: 1,
    caseId,
    previousReportSha256: null,
    evidence,
    events: [{ type: 'acquisition', at, officer, note }],
  });
}

/** The bytes to download and sign. */
export function serializeReport(report: CustodyReport): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(layout(validate(report)));
}

/**
 * Reads an untrusted report file. Only the layout serializeReport writes is accepted, which also
 * catches repeated keys. A signature must still be checked over these bytes, not rewritten ones.
 */
export function parseReport(bytes: Uint8Array): CustodyReport {
  if (bytes.length > MAX_REPORT_BYTES) throw new Error('The report is larger than 1 MiB');
  let text: string;
  try {
    // A byte order mark is kept, so that it is refused and not silently dropped.
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new Error('The report is not valid UTF-8 text');
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('The report is not valid JSON');
  }
  const report = validate(value);
  if (layout(report) !== text) {
    throw new Error('The layout differs from what this app writes (spaces, line ends, key order or number format)');
  }
  return report;
}

/** Who has the item according to the entries. */
export function currentHolder(report: CustodyReport): string {
  return report.events.reduce((holder, e) => {
    if (e.type === 'handover') return e.to;
    return e.type === 'acquisition' ? e.officer : holder;
  }, '');
}

/** Things that do not add up. They are shown, not refused: the record should keep what was seen. */
export function reviewReport(report: CustodyReport, now = new Date()): string[] {
  const warnings: string[] = [];
  report.events.forEach((e, index) => {
    const warn = (text: string) => warnings.push(`Entry ${index + 1}: ${text}`);
    if (index > 0 && e.at < report.events[index - 1].at) warn('its time is earlier than the entry before it.');
    if (new Date(e.at) > now) warn('its time is later than the current time on this computer.');
    if (e.type === 'handover' && e.from !== currentHolder({ ...report, events: report.events.slice(0, index) })) {
      warn('the person handing over is not the holder recorded so far.');
    }
    if (e.type === 'verification' && (e.sha256 !== report.evidence.sha256 || e.size !== report.evidence.size)) {
      warn('the file observed differs from the file acquired.');
    }
  });
  return warnings;
}

/**
 * A new report with the entry added. lastFileSha256 is the hash of the report file last
 * imported or downloaded, or null if there is none yet.
 */
export function appendEvent(report: CustodyReport, entry: CustodyEvent, lastFileSha256: string | null): CustodyReport {
  return validate({
    ...report,
    previousReportSha256: lastFileSha256 ?? report.previousReportSha256,
    events: [...report.events, entry],
  });
}

export async function reportSha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  return bufToHex(await crypto.subtle.digest('SHA-256', bytes));
}
