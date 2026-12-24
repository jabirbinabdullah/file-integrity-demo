import React, { useEffect, useRef, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import {
  MAX_EVENTS,
  MAX_EVIDENCE_BYTES,
  MAX_REPORT_BYTES,
  appendEvent,
  currentHolder,
  isFilled,
  parseReport,
  reportSha256,
  reviewReport,
  serializeReport,
  startReport,
  tidy,
  type CustodyEvent,
  type CustodyReport,
} from '../utils/custody';
import { download } from '../utils/download';
import { visibleName } from '../utils/fileSignature';
import { computeFileHashes } from '../utils/hashUtils';
import { field, muted } from './cryptoStyles';
import { SignaturePanel } from './SignaturePanel';

interface Session {
  report: CustodyReport | null;
  /** SHA-256 of the report file last imported or downloaded. */
  lastFileSha256: string | null;
  /** The imported or downloaded bytes, kept while they still match the record. This is what gets signed. */
  reportFile: File | null;
  /** How many entries came from an imported file; 0 if the record was started here. */
  importedEntries: number;
}

const EMPTY: Session = { report: null, lastFileSha256: null, reportFile: null, importedEntries: 0 };

// Kept outside the component so switching tabs does not lose the record. A reload does.
let session = EMPTY;

const reportFileOf = (bytes: Uint8Array<ArrayBuffer>, report: CustodyReport) =>
  new File([bytes], `custody-report-${report.events.length}.json`, { type: 'application/json' });

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

type Outcome = { badge: 'success' | 'danger' | 'warning' | 'info'; label: string; text: string };

const panel = { padding: '24px' };
const heading = { fontSize: '1.05rem', fontWeight: 700, color: 'white', marginBottom: '12px' };
const label = { ...muted, display: 'block' };

/** Text that came from a file name or was typed: hidden characters are shown, direction is fixed. */
const Shown: React.FC<{ text: string }> = ({ text }) => (
  <bdo dir="ltr" style={{ direction: 'ltr', unicodeBidi: 'bidi-override', overflowWrap: 'anywhere', color: 'white' }}>
    {visibleName(text)}
  </bdo>
);

// `imported` entries were not checked on this page, so their result is worded as what the file records.
const Entry: React.FC<{ entry: CustodyEvent; report: CustodyReport; imported: boolean }> = ({ entry, report, imported }) => (
  <li style={{ ...muted, marginBottom: '12px' }}>
    <strong style={{ color: 'white' }}>{entry.type.toUpperCase()}</strong> at {entry.at}
    <br />
    {entry.type === 'handover' ? (
      <>
        From <Shown text={entry.from} /> to <Shown text={entry.to} />
      </>
    ) : (
      <>
        Officer: <Shown text={entry.officer} />
      </>
    )}
    {entry.type === 'verification' && (
      <>
        <br />
        {entry.sha256 === report.evidence.sha256 && entry.size === report.evidence.size ? (
          <span className={`badge ${imported ? 'badge-info' : 'badge-success'}`}>{imported ? 'RECORDED AS MATCH' : 'MATCH'}</span>
        ) : (
          <span className="badge badge-danger">{imported ? 'RECORDED AS MISMATCH' : 'MISMATCH'}</span>
        )}{' '}
        {entry.size} bytes, <code style={{ overflowWrap: 'anywhere' }}>{entry.sha256}</code>
      </>
    )}
    {entry.note && (
      <>
        <br />
        Note: <Shown text={entry.note} />
      </>
    )}
  </li>
);

interface PickerProps {
  file: File | null;
  onPick: (file: File) => void;
  button?: string;
  hint?: string;
}

const FilePicker: React.FC<PickerProps> = ({
  file,
  onPick,
  button = 'Choose evidence file',
  hint = 'none chosen (up to 200 MB)',
}) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div style={{ ...muted, marginBottom: '12px' }}>
      <input
        type="file"
        ref={input}
        style={{ display: 'none' }}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = ''; // an edited file with the same name must be read again
          if (picked) onPick(picked);
        }}
      />
      <button type="button" className="btn btn-secondary" onClick={() => input.current?.click()}>
        {button}
      </button>{' '}
      {file ? <Shown text={file.name} /> : hint}
    </div>
  );
};

export const CustodyLog: React.FC = () => {
  const [record, setRecord] = useState(session);
  const { report, lastFileSha256, reportFile, importedEntries } = record;
  const [caseId, setCaseId] = useState('');
  const [officer, setOfficer] = useState('');
  const [receiver, setReceiver] = useState('');
  const [verifier, setVerifier] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const running = useRef<AbortController | null>(null);

  // Leaving the tab stops a running hash, so nothing is recorded behind the user's back.
  useEffect(() => () => running.current?.abort(), []);

  const save = (changes: Partial<Session>) => {
    session = { ...session, ...changes };
    setRecord(session);
  };

  const clearForm = () => {
    setCaseId('');
    setOfficer('');
    setReceiver('');
    setVerifier('');
    setFile(null);
    setNote('');
  };

  const pick = (picked: File) => {
    setOutcome(null);
    setFile(picked);
  };

  const failed = (label: string, err: unknown) => setOutcome({ badge: 'warning', label, text: message(err) });

  /**
   * Hashes the chosen file, then passes what was observed on. NOT CHECKED means it could not be
   * read; NOT RECORDED means it was read but the entry was refused.
   */
  const observe = async (addEntry: (size: number, sha256: string, at: string) => void) => {
    const chosen = file!;
    const controller = new AbortController();
    running.current = controller;
    setOutcome(null);
    setBusy(true);
    setProgress(0);
    try {
      if (chosen.size > MAX_EVIDENCE_BYTES) throw new Error('This file is larger than the 200 MB limit');
      const { sha256 } = await computeFileHashes(chosen, setProgress, controller.signal);
      controller.signal.throwIfAborted();
      try {
        // The time is when the hash was finished, taken from this computer's clock.
        addEntry(chosen.size, sha256, new Date().toISOString());
        setFile(null);
        setNote('');
      } catch (err) {
        setOutcome({ badge: 'warning', label: 'NOT RECORDED', text: `${message(err)}. The file's SHA-256 is ${sha256}.` });
      }
    } catch (err) {
      if (controller.signal.aborted) setOutcome({ badge: 'info', label: 'CANCELLED', text: 'Nothing was recorded.' });
      else failed('NOT CHECKED', err);
    } finally {
      running.current = null;
      setBusy(false);
      setProgress(null);
    }
  };

  const acquire = () =>
    observe((size, sha256, at) => {
      save({ ...EMPTY, report: startReport(tidy(caseId), { name: file!.name, size, sha256 }, tidy(officer), note.trim(), at) });
      setOutcome({ badge: 'info', label: 'RECORDED', text: 'Acquisition recorded.' });
    });

  const verify = () =>
    observe((size, sha256, at) => {
      const next = appendEvent(
        report!,
        { type: 'verification', at, officer: tidy(verifier), size, sha256, note: note.trim() },
        session.lastFileSha256
      );
      save({ report: next, reportFile: null });
      setOutcome(
        sha256 === report!.evidence.sha256 && size === report!.evidence.size
          ? {
              badge: 'success',
              label: 'MATCH',
              text: session.importedEntries
                ? 'Same content as the SHA-256 stated in the imported report. That does not show the report is genuine. Recorded.'
                : 'Same content as at acquisition. Recorded.',
            }
          : {
              badge: 'danger',
              label: 'MISMATCH',
              text: `The content differs from ${
                session.importedEntries ? 'the SHA-256 or size stated in the imported report' : 'the acquired file'
              }: it changed, or another file was chosen. This was recorded too.`,
            }
      );
    });

  const handOver = () => {
    try {
      const entry: CustodyEvent = {
        type: 'handover',
        at: new Date().toISOString(),
        from: currentHolder(report!),
        to: tidy(receiver),
        note: note.trim(),
      };
      save({ report: appendEvent(report!, entry, session.lastFileSha256), reportFile: null });
      setReceiver('');
      setNote('');
      setOutcome({ badge: 'info', label: 'RECORDED', text: 'Handover recorded.' });
    } catch (err) {
      failed('NOT RECORDED', err);
    }
  };

  /** Reads or writes a report file. Leaving the tab aborts it, so it cannot change a newer record. */
  const transfer = async (failure: string, work: (signal: AbortSignal) => Promise<void>) => {
    if (running.current) return; // a file dialog opened earlier can return during other work
    const controller = new AbortController();
    running.current = controller;
    setOutcome(null);
    setBusy(true);
    try {
      await work(controller.signal);
    } catch (err) {
      if (!controller.signal.aborted) failed(failure, err);
    } finally {
      running.current = null;
      setBusy(false);
    }
  };

  const downloadReport = () =>
    transfer('NOT DOWNLOADED', async (signal) => {
      let { reportFile: out, lastFileSha256: hash } = session;
      if (!out) {
        const bytes = serializeReport(report!);
        hash = await reportSha256(bytes);
        signal.throwIfAborted();
        out = reportFileOf(bytes, report!);
        save({ reportFile: out, lastFileSha256: hash });
      }
      download(out.name, out, 'application/json');
      setOutcome({
        badge: 'info',
        label: 'DOWNLOAD STARTED',
        text: `${out.name}, SHA-256 ${hash}. The next entry will refer to this value; check that the file was saved.`,
      });
    });

  // The bytes are read once; parsing, the hash and any signature check all use those same bytes.
  const importReport = (picked: File) =>
    transfer('NOT IMPORTED', async (signal) => {
      if (picked.size > MAX_REPORT_BYTES) throw new Error('The report is larger than 1 MiB');
      const bytes = new Uint8Array(await picked.arrayBuffer());
      if (bytes.length !== picked.size) throw new Error('The file changed or could not be read completely');
      const next = parseReport(bytes);
      const hash = await reportSha256(bytes);
      signal.throwIfAborted();
      const typed = file !== null || [caseId, officer, receiver, verifier, note].some((value) => value !== '');
      if (
        (session.report || typed) &&
        !window.confirm('Replace what is on this page with the imported report? Anything not downloaded or recorded is lost.')
      ) {
        setOutcome({ badge: 'info', label: 'CANCELLED', text: 'Nothing was imported.' });
        return;
      }
      // The same bytes keep the same File, so a signature made for it can still be downloaded.
      const kept = session.lastFileSha256 === hash ? session.reportFile : null;
      save({ report: next, lastFileSha256: hash, reportFile: kept ?? reportFileOf(bytes, next), importedEntries: next.events.length });
      clearForm();
      setOutcome({ badge: 'info', label: 'IMPORTED', text: 'The report format was read. Importing checks no signature.' });
    });

  const startOver = () => {
    if (!window.confirm('Erase the record on this page? Anything not downloaded is lost.')) return;
    save(EMPTY);
    clearForm();
    setOutcome(null);
  };

  const text = (name: React.ReactNode, value: string, set: (value: string) => void, maxLength: number) => (
    <label style={label}>
      {name}
      <input style={field} value={value} maxLength={maxLength} autoComplete="off" onChange={(e) => set(e.target.value)} />
    </label>
  );

  const warnings = report ? reviewReport(report) : [];
  const full = report !== null && report.events.length >= MAX_EVENTS;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="glass-panel" style={panel}>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'white', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ClipboardList size={20} color="var(--accent-cyan)" /> Chain of Custody (simulation)
        </h2>
        <p style={muted}>
          A learning exercise, not legal evidence. Names are typed and not checked, times come from this computer&apos;s clock,
          and anyone holding a downloaded report can edit it. Use made-up names and data. The record stays when you switch tabs
          and is lost when the page is reloaded, so download it to keep it. Switching tabs while a file is being hashed cancels it,
          and nothing is recorded. It also discards anything typed but not recorded, and any signature not downloaded.
        </p>
      </div>

      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '24px', minWidth: 0 }}>
        <div className="glass-panel" style={panel}>
          <h3 style={heading}>Continue from a report file</h3>
          <FilePicker file={null} onPick={importReport} button="Import report" hint="a downloaded .json report, up to 1 MiB" />
        </div>

        {!report ? (
          <form
            className="glass-panel"
            style={panel}
            onSubmit={(e) => {
              e.preventDefault();
              acquire();
            }}
          >
            <h3 style={heading}>Acquisition</h3>
            {text('Case ID', caseId, setCaseId, 100)}
            {text('Officer', officer, setOfficer, 100)}
            {text('Note (optional)', note, setNote, 500)}
            <FilePicker file={file} onPick={pick} />
            <button className="btn btn-primary" disabled={!file || !isFilled(caseId) || !isFilled(officer)}>
              Record acquisition
            </button>
          </form>
        ) : (
          <>
            <div className="glass-panel" style={panel}>
              <h3 style={heading}>Evidence</h3>
              <p style={{ ...muted, overflowWrap: 'anywhere' }}>
                Case: <Shown text={report.caseId} />
                <br />
                File: <Shown text={report.evidence.name} /> ({report.evidence.size} bytes)
                <br />
                SHA-256 at acquisition: <code style={{ color: 'white' }}>{report.evidence.sha256}</code>
                <br />
                Recorded holder: <Shown text={currentHolder(report)} />
              </p>
              {importedEntries > 0 && (
                <p style={muted}>
                  <span className="badge badge-warning">IMPORTED</span>{' '}
                  {importedEntries === 1 ? 'Entry 1' : `Entries 1 to ${importedEntries}`} came from a report file. The app read its
                  format only; that does not check a signature. Unless a signature you received for that file showed VALID with the
                  signer&apos;s key, confirmed by its fingerprint, treat {importedEntries === 1 ? 'it' : 'them'} as unsigned. Signing
                  it yourself does not show where {importedEntries === 1 ? 'it' : 'they'} came from.
                </p>
              )}
              <h3 style={{ ...heading, marginTop: '16px' }}>Entries</h3>
              <ol style={{ paddingLeft: '20px' }}>
                {report.events.map((entry, index) => (
                  <Entry key={index} entry={entry} report={report} imported={index < importedEntries} />
                ))}
              </ol>
              {warnings.length > 0 ? (
                <ul role="alert" style={{ ...muted, color: '#fbbf24', paddingLeft: '20px' }}>
                  {warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              ) : (
                <p style={muted}>These checks found nothing inconsistent. That does not show the entries are true.</p>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
                <button className="btn btn-primary" onClick={downloadReport}>
                  Download report
                </button>
                <button className="btn btn-secondary" onClick={startOver}>
                  Start a new record
                </button>
              </div>
              {reportFile ? (
                <p style={{ ...muted, marginTop: '16px', overflowWrap: 'anywhere' }}>
                  Report file: <code style={{ color: 'white' }}>{reportFile.name}</code>
                  <br />
                  SHA-256: <code style={{ color: 'white' }}>{lastFileSha256}</code>
                  <br />
                  A signature covers only this file. An older report with a valid signature still passes, even if newer entries
                  exist elsewhere. Ask the signer how many entries the latest report has, or for its SHA-256. Download the signature
                  before adding an entry or switching tabs.
                </p>
              ) : (
                <p style={{ ...muted, marginTop: '16px' }}>To sign this report or check its signature, download it first.</p>
              )}
            </div>

            {reportFile && (
              // A new file gets a new panel, so an old signature or result cannot be read as belonging to it.
              <SignaturePanel key={lastFileSha256} file={reportFile} tooLarge={false} source="the report file named above" />
            )}

            <div className="glass-panel" style={panel}>
              <h3 style={heading}>Add an entry</h3>
              {full && <p style={{ ...muted, color: '#fbbf24' }}>This record has {MAX_EVENTS} entries, the most a report can hold.</p>}
              {text('Note for this entry (optional)', note, setNote, 500)}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handOver();
                }}
                style={{ marginBottom: '20px' }}
              >
                {text(
                  <>
                    Hand over from <Shown text={currentHolder(report)} /> to
                  </>,
                  receiver,
                  setReceiver,
                  100
                )}
                <button className="btn btn-secondary" disabled={full || !isFilled(receiver)}>
                  Record handover
                </button>
              </form>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verify();
                }}
              >
                {text('Verifying officer', verifier, setVerifier, 100)}
                <FilePicker file={file} onPick={pick} />
                <button className="btn btn-secondary" disabled={full || !file || !isFilled(verifier)}>
                  Verify file and record
                </button>
              </form>
            </div>
          </>
        )}
      </fieldset>

      {/* Stays in view, since the buttons that lead to a message are spread over a long page. */}
      <div style={{ position: 'sticky', bottom: 0, background: 'var(--bg-primary, #0b0f19)', color: 'white', fontSize: '0.9rem', overflowWrap: 'anywhere' }}>
        <div role="status">
          {outcome && (
            <div style={{ padding: '12px 0' }}>
              <span className={`badge badge-${outcome.badge}`}>{outcome.label}</span> {outcome.text}
            </div>
          )}
        </div>
        {progress !== null && (
          <div style={{ ...muted, padding: '12px 0' }}>
            Hashing... {progress}%{' '}
            <button className="btn btn-secondary" onClick={() => running.current?.abort()}>
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
