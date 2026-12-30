import React, { useEffect, useRef, useState } from 'react';
import { FileCheck, Upload, CheckCircle, XCircle, AlertCircle, Sparkles, Filter } from 'lucide-react';
import { addFiles, checkManifest, findUnlisted, type ManifestItem } from '../utils/batchCheck';
import { computeFileHashes, isWeakAlgorithm } from '../utils/hashUtils';
import { findSkippedLines, findSpacedNames, parseManifest } from '../utils/manifest';

const SAMPLE_MANIFEST = `4a1aaf6df66362bc05ca7c8b28d439d4e45459ab03e8bd6a2f9932eb84dd01eb  confidential_document.txt
2605fb49ec024e24ec018fb0905b768311b207b81db7a4a0dd60fae4ff4f7c28  software_release_v1.0.tar.gz
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  empty_config.json
c80dfb778ddc7cffdb43e0a79e86340b8808476d2b940a1b25a1708e503a0829  server_config.ini`;

export const BatchVerifier: React.FC = () => {
  const [manifestText, setManifestText] = useState<string>(SAMPLE_MANIFEST);
  const [uploadedFiles, setUploadedFiles] = useState<Map<string, File>>(new Map());
  const [replacedNames, setReplacedNames] = useState<string[]>([]);
  const [results, setResults] = useState<ManifestItem[]>([]);
  const [checking, setChecking] = useState<boolean>(false);
  const [filter, setFilter] = useState<'ALL' | ManifestItem['status']>('ALL');

  const currentRun = useRef<AbortController | null>(null);

  // Stops hashing when the tab is closed or switched.
  useEffect(() => () => currentRun.current?.abort(), []);

  /** Cancels the running check and returns the controller for the next one. */
  const cancelRun = () => {
    currentRun.current?.abort();
    return (currentRun.current = new AbortController());
  };

  // The manifest is passed in because state set in the same event is not visible yet.
  const runBatchCheck = async (filesMap = uploadedFiles, text = manifestText, delayMs = 0) => {
    const { signal } = cancelRun();
    setResults([]); // old results must not stay next to a newer manifest
    setChecking(true);
    try {
      // While typing, wait for a pause before reading the files again.
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
      const evaluated = await checkManifest(parseManifest(text), [...filesMap.values()], computeFileHashes, signal);
      setResults(evaluated);
      setChecking(false);
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  };

  const handleFileUpload = (incoming: FileList) => {
    const { files, replaced } = addFiles(uploadedFiles, Array.from(incoming));
    setUploadedFiles(files);
    // Keeps earlier warnings until the files are cleared.
    setReplacedNames((names) => [...new Set([...names, ...replaced])]);
    runBatchCheck(files);
  };

  const clearFiles = () => {
    cancelRun();
    setUploadedFiles(new Map());
    setReplacedNames([]);
    setResults([]);
    setChecking(false);
  };

  const loadDemoBatch = async () => {
    const file1 = new File(
      ["Account Balance: $10,000,000\nAuthor: Alice\nStatus: Approved\n"],
      "confidential_document.txt",
      { type: "text/plain" }
    );
    const file2 = new File(
      ["Building simulated release archive...\nBinary data payload 0x89 0x50 0x4E 0x47\n"],
      "software_release_v1.0.tar.gz",
      { type: "application/gzip" }
    );

    // Demo FAIL case: the manifest holds the hash of "allow_root_login=no".
    const file3 = new File(
      ["server_port=443\nallow_root_login=yes\n"],
      "server_config.ini",
      { type: "text/plain" }
    );
    const { files } = addFiles(new Map(), [file1, file2, file3]);
    setManifestText(SAMPLE_MANIFEST);
    setUploadedFiles(files);
    setReplacedNames([]);
    await runBatchCheck(files, SAMPLE_MANIFEST);
  };

  const filteredResults = results.filter((r) => {
    if (filter === 'ALL') return true;
    return r.status === filter;
  });

  const passedCount = results.filter((r) => r.status === 'PASS').length;
  const failedCount = results.filter((r) => r.status === 'FAIL').length;
  const missingCount = results.filter((r) => r.status === 'MISSING').length;
  const errorCount = results.filter((r) => r.status === 'ERROR').length;

  const skippedLines = findSkippedLines(manifestText);
  const entries = parseManifest(manifestText);
  const unlisted = findUnlisted(entries, [...uploadedFiles.keys()]);
  const spaced = findSpacedNames(entries);
  const notices = [
    skippedLines.length > 0 && `Manifest line(s) ${skippedLines.join(', ')} could not be read and were NOT checked.`,
    unlisted.length > 0 && `Not in the manifest, so NOT checked: ${unlisted.join(', ')}`,
    replacedNames.length > 0 && `Same file name loaded again, only the last one is used: ${replacedNames.join(', ')}`,
    spaced.length > 0 &&
      `Name starts or ends with a space (used exactly as written): ${spaced.map((n) => `"${n}"`).join(', ')}`,
  ].filter((n): n is string => Boolean(n));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Manifest Input Section */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileCheck size={22} color="var(--accent-cyan)" /> Batch Manifest Verifier (sha256sum / checksums.txt)
            </h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              Check the files you load against a checksum manifest. Files are matched by name only; folder structure is not checked.
            </p>
          </div>
          <button className="btn btn-secondary" onClick={loadDemoBatch}>
            <Sparkles size={16} color="var(--accent-cyan)" /> Load Demo Files & Manifest
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '20px' }}>
          {/* Manifest Editor */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
              Checksum Manifest (e.g. SHA256SUMS / checksums.txt format):
            </label>
            <textarea
              value={manifestText}
              onChange={(e) => {
                setManifestText(e.target.value);
                runBatchCheck(uploadedFiles, e.target.value, 300);
              }}
              placeholder="e.g. 4a1aaf6df6... confidential_document.txt"
              style={{
                width: '100%',
                height: '140px',
                background: '#090d16',
                color: 'var(--accent-cyan)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.8rem',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                resize: 'none',
              }}
            />
          </div>

          {/* Files Upload Dropzone */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
              Upload Target Files to Audit:
            </label>
            <div
              className="dropzone"
              style={{ height: '140px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', padding: '16px' }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files) {
                  handleFileUpload(e.dataTransfer.files);
                }
              }}
              onClick={() => {
                const el = document.getElementById('batch-file-input');
                el?.click();
              }}
            >
              <input
                id="batch-file-input"
                type="file"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files) handleFileUpload(e.target.files);
                  // Lets the same file be picked again after it was edited on disk.
                  e.target.value = '';
                }}
              />
              <Upload size={32} color="var(--accent-cyan)" style={{ marginBottom: '8px' }} />
              <div style={{ fontSize: '0.85rem', color: 'white', fontWeight: 600 }}>
                Drop files here or click to select
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                {uploadedFiles.size > 0
                  ? `${uploadedFiles.size} files loaded`
                  : 'Select files matching the manifest (up to 200 MB each)'}
              </div>
            </div>
            {uploadedFiles.size > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>
                  Loaded: {[...uploadedFiles.keys()].join(', ')}
                </span>
                <button className="btn btn-secondary" onClick={clearFiles} style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                  Clear files
                </button>
              </div>
            )}
          </div>
        </div>

        {notices.map((notice) => (
          <div key={notice} className="badge badge-warning" style={{ display: 'flex', marginTop: '12px', padding: '8px 12px', whiteSpace: 'pre-wrap', textTransform: 'none', overflowWrap: 'anywhere' }}>
            <AlertCircle size={14} /> {notice}
          </div>
        ))}
        {checking && (
          <div role="status" style={{ marginTop: '12px', fontSize: '0.85rem', color: 'var(--accent-cyan)' }}>
            Checking files...
          </div>
        )}
      </div>

      {/* Audit Summary & Results Table */}
      {results.length > 0 && (
        <div className="glass-panel" style={{ padding: '24px' }}>
          {/* Summary Cards */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              <div className="badge badge-info" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
                Total: {results.length} Entries
              </div>
              <div className="badge badge-success" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
                Passed: {passedCount}
              </div>
              <div className="badge badge-danger" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
                Failed: {failedCount}
              </div>
              <div className="badge badge-warning" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
                Missing: {missingCount}
              </div>
              <div className="badge badge-warning" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
                Errors: {errorCount}
              </div>
            </div>

            {/* Filters */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <Filter size={16} color="var(--text-muted)" />
              {(['ALL', 'PASS', 'FAIL', 'MISSING', 'ERROR'] as const).map((f) => (
                <button
                  key={f}
                  className={`btn ${filter === f ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFilter(f)}
                  style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {failedCount > 0 && (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              MISMATCH: the content differs from the expected value, or the manifest uses another algorithm of the same
              length (BLAKE2 and SHA-3 are not supported). The algorithm is guessed from the hash length.
            </p>
          )}

          {/* Results Table */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '12px 16px' }}>Status</th>
                  <th style={{ padding: '12px 16px' }}>Filename</th>
                  <th style={{ padding: '12px 16px' }}>Expected Checksum</th>
                  <th style={{ padding: '12px 16px' }}>Calculated Hash</th>
                </tr>
              </thead>
              <tbody>
                {filteredResults.map((r, idx) => (
                  <tr
                    key={idx}
                    style={{
                      borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                      background: idx % 2 === 0 ? 'rgba(15, 23, 42, 0.3)' : 'transparent',
                    }}
                  >
                    <td style={{ padding: '12px 16px' }}>
                      {r.status === 'PASS' && (
                        <span className="badge badge-success">
                          <CheckCircle size={14} /> PASS
                        </span>
                      )}
                      {r.status === 'FAIL' && (
                        <span className="badge badge-danger">
                          <XCircle size={14} /> MISMATCH
                        </span>
                      )}
                      {r.status === 'MISSING' && (
                        <span className="badge badge-warning">
                          <AlertCircle size={14} /> MISSING
                        </span>
                      )}
                      {r.status === 'ERROR' && (
                        <span className="badge badge-warning">
                          <AlertCircle size={14} /> ERROR
                        </span>
                      )}
                      {r.algorithm && (
                        <div style={{ fontSize: '0.7rem', marginTop: '4px', color: isWeakAlgorithm(r.algorithm) ? 'var(--accent-amber)' : 'var(--text-muted)' }}>
                          {r.algorithm}
                          {isWeakAlgorithm(r.algorithm) && ' (weak)'}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: 600, color: 'white', whiteSpace: 'pre-wrap' }}>{r.filename}</td>
                    <td style={{ padding: '12px 16px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', fontSize: '0.775rem' }}>
                      {r.expectedHash}
                    </td>
                    <td style={{ padding: '12px 16px', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)', fontSize: '0.775rem' }}>
                      {r.actualHash || r.error || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
