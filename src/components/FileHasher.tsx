import React, { useState, useRef, useEffect } from 'react';
import { Upload, Copy, Check, ShieldCheck, ShieldAlert, Sparkles } from 'lucide-react';
import { computeFileHashes, computeStringHashes, isWeakAlgorithm, type HashResult } from '../utils/hashUtils';
import { copyText } from '../utils/clipboard';
import { IdenticonView } from './IdenticonView';

export const FileHasher: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [hashes, setHashes] = useState<HashResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [expectedHash, setExpectedHash] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const currentRun = useRef<AbortController | null>(null);

  // Stops hashing when the tab is closed or switched.
  useEffect(() => () => currentRun.current?.abort(), []);

  /** Returns false when a newer file replaced this one, or hashing failed. */
  const handleFileChange = async (selectedFile: File): Promise<boolean> => {
    currentRun.current?.abort();
    const run = new AbortController();
    currentRun.current = run;

    setFile(selectedFile);
    setHashes(null); // never show the previous file's hashes under the new name
    setError(null);
    setLoading(true);
    setProgress(0);

    try {
      const res = await computeFileHashes(selectedFile, (p) => !run.signal.aborted && setProgress(p), run.signal);
      if (run.signal.aborted) return false;
      setHashes(res);
      setLoading(false);
      return true;
    } catch (err) {
      if (run.signal.aborted) return false;
      setError(`Could not hash this file: ${err instanceof Error ? err.message : String(err)}`);
      setLoading(false);
      return false;
    }
  };

  const loadSampleFile = async () => {
    const sampleText = `Software Release Package v2.4.0\nBuild Date: 2026-09-24\nSHA-256 Verified Binary Payload\n`;
    const sampleBlob = new Blob([sampleText], { type: 'text/plain' });
    const sampleFile = new File([sampleBlob], 'release-v2.4.0.txt', { type: 'text/plain' });

    // Also auto-set expected hash for seamless demo
    if (await handleFileChange(sampleFile)) {
      const run = currentRun.current;
      const res = await computeStringHashes(sampleText);
      // Another file may have been picked meanwhile.
      if (run === currentRun.current) setExpectedHash(res.sha256);
    }
  };

  const copyToClipboard = async (text: string, key: string) => {
    setCopiedKey(null);
    const ok = await copyText(text);
    setCopyFailed(!ok);
    if (!ok) return;
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const getVerificationStatus = () => {
    if (!hashes || !expectedHash.trim()) return null;
    const cleanExpected = expectedHash.trim().toLowerCase();

    if (cleanExpected === hashes.sha256.toLowerCase()) {
      return { match: true, algo: 'SHA-256' };
    } else if (cleanExpected === hashes.md5.toLowerCase()) {
      return { match: true, algo: 'MD5' };
    } else if (cleanExpected === hashes.sha1.toLowerCase()) {
      return { match: true, algo: 'SHA-1' };
    } else if (cleanExpected === hashes.sha512.toLowerCase()) {
      return { match: true, algo: 'SHA-512' };
    }

    return { match: false, algo: 'Unknown / Mismatch' };
  };

  const status = getVerificationStatus();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Upload Zone & Quick Sample */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'white' }}>File Checksum Calculator</h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              Upload any file to calculate MD5, SHA-1, SHA-256, and SHA-512 cryptographic hashes.
            </p>
          </div>
          <button className="btn btn-secondary" onClick={loadSampleFile}>
            <Sparkles size={16} color="var(--accent-cyan)" /> Load Demo File
          </button>
        </div>

        <div
          className="dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files && e.dataTransfer.files[0]) {
              handleFileChange(e.dataTransfer.files[0]);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            type="file"
            ref={fileInputRef}
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileChange(e.target.files[0]);
              }
              // Lets the same file be picked again after it was edited on disk.
              e.target.value = '';
            }}
          />
          <Upload size={40} color="var(--accent-cyan)" style={{ margin: '0 auto 12px auto' }} />
          <p style={{ fontWeight: 600, fontSize: '1rem', color: 'white', marginBottom: '4px', overflowWrap: 'anywhere' }}>
            {file ? file.name : 'Drag and drop a file here, or click to browse'}
          </p>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {file
              ? `${(file.size / 1024).toFixed(2)} KB | ${file.type || 'Binary file'}`
              : 'All file formats (PDF, ZIP, EXE, images, videos), supported up to 200 MB'}
          </p>
        </div>

        {error && (
          <div role="alert" style={{ marginTop: '16px', color: '#fb7185', fontSize: '0.85rem' }}>
            {error}
          </div>
        )}

        {loading && (
          <div style={{ marginTop: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
              <span>Computing Hash Digest...</span>
              <span>{progress}%</span>
            </div>
            <div style={{ height: '6px', width: '100%', background: '#1f2937', borderRadius: '3px', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${progress}%`,
                  background: 'linear-gradient(90deg, var(--accent-cyan), var(--accent-blue))',
                  transition: 'width 0.2s ease',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Verification Check & Results */}
      {hashes && (
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '16px', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={20} color="var(--accent-emerald)" /> Hash Verification & Fingerprints
          </h3>

          {/* Expected Hash Input */}
          <div style={{ marginBottom: '24px', background: 'rgba(15, 23, 42, 0.6)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '8px' }}>
              Paste Expected Checksum (from publisher / website):
            </label>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="e.g. 4a1aaf6df66362bc05ca7c8b28d439d4e45459ab03e8bd6a2f9932eb84dd01eb"
                value={expectedHash}
                onChange={(e) => setExpectedHash(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: '#090d16',
                  border: '1px solid var(--border-color)',
                  color: 'white',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.85rem',
                }}
              />
              {expectedHash && (
                <button
                  className="btn btn-secondary"
                  onClick={() => setExpectedHash('')}
                  style={{ padding: '10px 14px' }}
                >
                  Clear
                </button>
              )}
            </div>

            {/* Match Status Banner */}
            {status && (
              <div
                style={{
                  marginTop: '16px',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  background: status.match ? 'rgba(16, 185, 129, 0.12)' : 'rgba(244, 63, 94, 0.12)',
                  border: `1px solid ${status.match ? 'rgba(16, 185, 129, 0.4)' : 'rgba(244, 63, 94, 0.4)'}`,
                }}
              >
                {status.match ? (
                  <>
                    <ShieldCheck size={24} color="#34d399" />
                    <div>
                      <div style={{ color: '#34d399', fontWeight: 700, fontSize: '0.95rem' }}>
                        HASH MATCH ✅
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        The calculated {status.algo} hash equals your expected checksum, so the contents match the file that checksum was made from. This shows authenticity only if the checksum came from a trusted source.
                        {isWeakAlgorithm(status.algo) && ` ${status.algo} is weak: a match does not rule out a deliberately crafted substitute.`}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <ShieldAlert size={24} color="#fb7185" />
                    <div>
                      <div style={{ color: '#fb7185', fontWeight: 700, fontSize: '0.95rem' }}>
                        HASH MISMATCH ❌
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        The file hash does NOT match the expected checksum! The file may be corrupt, modified, or tampered with.
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {copyFailed && (
            <div role="alert" style={{ marginBottom: '12px', color: '#fb7185', fontSize: '0.85rem' }}>
              Copy failed. The clipboard still holds its previous content, so select the text and copy it manually.
            </div>
          )}

          {/* Hashes List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {[
              { label: 'SHA-256 (Recommended)', key: 'sha256', val: hashes.sha256, rec: true },
              { label: 'MD5 (Legacy / Fast Check)', key: 'md5', val: hashes.md5, rec: false },
              { label: 'SHA-1 (Legacy)', key: 'sha1', val: hashes.sha1, rec: false },
              { label: 'SHA-512 (High Security)', key: 'sha512', val: hashes.sha512, rec: false },
            ].map((item) => (
              <div
                key={item.key}
                style={{
                  background: 'rgba(15, 23, 42, 0.4)',
                  padding: '16px',
                  borderRadius: '12px',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  flexWrap: 'wrap',
                }}
              >
                {/* Visual Fingerprint Identicon */}
                <IdenticonView hash={item.val} size={48} />

                <div style={{ flex: 1, minWidth: 'min(100%, 250px)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'white' }}>{item.label}</span>
                    {item.rec && <span className="badge badge-info">Standard</span>}
                    {expectedHash.trim().toLowerCase() === item.val.toLowerCase() && (
                      <span className="badge badge-success">Matching Input</span>
                    )}
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.825rem',
                      color: 'var(--accent-cyan)',
                      wordBreak: 'break-all',
                      background: '#090d16',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid rgba(255,255,255,0.05)',
                    }}
                  >
                    {item.val}
                  </div>
                </div>

                <button
                  className="btn btn-secondary"
                  onClick={() => copyToClipboard(item.val, item.key)}
                  style={{ padding: '8px 12px' }}
                  title="Copy Hash"
                >
                  {copiedKey === item.key ? <Check size={16} color="#34d399" /> : <Copy size={16} />}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
