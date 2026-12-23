import React, { useRef, useState } from 'react';
import { Upload, FileSearch } from 'lucide-react';
import { HEADER_BYTES, inspectFile, readHeader, toHexRows, visibleName, type Inspection, type Verdict } from '../utils/fileSignature';
import { SAMPLES, sampleFile } from '../utils/inspectorSamples';

const PREVIEW_BYTES = 256;

const BADGE: Record<Verdict, string> = {
  CONSISTENT: 'badge-info', // not green: a matching signature does not mean the file is safe
  CONTAINER: 'badge-info',
  UNKNOWN: 'badge-warning',
  MISMATCH: 'badge-danger',
};

// Shows a name's characters in their stored order, so right-to-left text cannot reorder the extension.
const nameStyle: React.CSSProperties = { direction: 'ltr', unicodeBidi: 'bidi-override', overflowWrap: 'anywhere' };

interface Report {
  name: string;
  size: number;
  header: Uint8Array;
  inspection: Inspection;
}

export const FileInspector: React.FC = () => {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const latestRead = useRef(0);

  const inspect = async (file: File, dropped = 1) => {
    const read = ++latestRead.current;
    setReport(null); // never show the previous file's bytes under the new name
    setError(null);
    setShowAll(false);
    setNotice(dropped > 1 ? `${dropped} files were dropped; only the first one was inspected.` : null);
    try {
      const header = await readHeader(file);
      if (read !== latestRead.current) return;
      setReport({ name: file.name, size: file.size, header, inspection: inspectFile(file.name, header) });
    } catch (err) {
      if (read !== latestRead.current) return;
      setError(`Could not read this file: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const rows = report ? toHexRows(report.header.subarray(0, showAll ? HEADER_BYTES : PREVIEW_BYTES)) : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'white', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileSearch size={20} color="var(--accent-cyan)" /> File Type Inspector
        </h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
          Compares a file's extension with the signature (magic number) in its first bytes. Only the first 4 KB are read, so data
          appended later is not seen. A signature can be faked: it is a clue, not proof.
        </p>
        <div
          className="dropzone"
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            inputRef.current?.click();
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const { files } = e.dataTransfer;
            if (files[0]) inspect(files[0], files.length);
          }}
        >
          <input
            type="file"
            ref={inputRef}
            style={{ display: 'none' }}
            onChange={(e) => {
              const picked = e.target.files?.[0];
              if (picked) inspect(picked);
              e.target.value = ''; // picking the same file again must re-read it
            }}
          />
          <Upload size={28} color="var(--accent-cyan)" />
          <p style={{ fontWeight: 600, color: 'white', margin: '8px 0 4px' }}>Drop a file here, or click to browse</p>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>The file stays in your browser and is never executed</p>
        </div>
        {/* Labelled by number only, so the name does not give the answer away. */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginTop: '16px' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Lab case files (synthetic):</span>
          {SAMPLES.map((sample, i) => (
            <button key={sample.name} className="btn btn-secondary" onClick={() => inspect(sampleFile(i))}>
              Case {i + 1}
            </button>
          ))}
        </div>
        {notice && <p style={{ marginTop: '12px', color: '#fbbf24', fontSize: '0.85rem' }}>{notice}</p>}
        {error && (
          <div role="alert" style={{ marginTop: '16px', color: '#fb7185', fontSize: '0.85rem' }}>
            {error}
          </div>
        )}
      </div>

      {/* Always present, so screen readers announce the verdict without reading the hex dump. */}
      <div role="status" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' }}>
        {report && `${report.inspection.verdict}. ${report.inspection.explanation}`}
      </div>

      {report && (
        <div className="glass-panel" style={{ padding: '24px' }} data-testid="report">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', marginBottom: '12px' }}>
            <span className={`badge ${BADGE[report.inspection.verdict]}`}>{report.inspection.verdict}</span>
            <strong style={{ color: 'white' }}>
              <bdo dir="ltr" style={nameStyle}>{visibleName(report.name)}</bdo>
            </strong>
          </div>
          <p style={{ fontSize: '0.9rem', color: 'white', marginBottom: '8px', overflowWrap: 'anywhere' }}>{report.inspection.explanation}</p>
          {report.inspection.warnings.map((warning) => (
            <p key={warning} style={{ fontSize: '0.85rem', color: '#fbbf24', marginBottom: '4px', ...nameStyle }}>
              ⚠ {warning}
            </p>
          ))}
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '8px 0 16px', ...nameStyle }}>
            Size: {report.size.toLocaleString('en-US')} bytes &bull; Extension:{' '}
            {report.inspection.extension ? `.${visibleName(report.inspection.extension)}` : 'none'} &bull; Signature:{' '}
            {report.inspection.type?.name ?? 'none recognised'}
          </p>

          {rows.length > 0 && (
            <>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                Showing the first {Math.min(report.header.length, showAll ? HEADER_BYTES : PREVIEW_BYTES).toLocaleString('en-US')} of{' '}
                {report.size.toLocaleString('en-US')} bytes
              </p>
              <div role="region" aria-label="Hex and ASCII view" tabIndex={0} style={{ overflow: 'auto', maxHeight: '420px' }}>
                <pre
                  style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}
                >
                  {rows.map((row) => `${row.offset}  ${row.hex.padEnd(47)}  ${row.ascii}`).join('\n')}
                </pre>
              </div>
              {report.header.length > PREVIEW_BYTES && (
                <button className="btn btn-secondary" style={{ marginTop: '12px' }} onClick={() => setShowAll(!showAll)}>
                  {showAll ? 'Show first 256 bytes' : `Show ${report.header.length.toLocaleString('en-US')} bytes`}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
