import React, { useState } from 'react';
import { FileCheck, Upload, CheckCircle, XCircle, AlertCircle, Sparkles, Filter } from 'lucide-react';
import { computeFileHashes } from '../utils/hashUtils';

interface ManifestItem {
  expectedHash: string;
  filename: string;
  actualHash?: string;
  status: 'PASS' | 'FAIL' | 'MISSING';
}

const SAMPLE_MANIFEST = `4a1aaf6df66362bc05ca7c8b28d439d4e45459ab03e8bd6a2f9932eb84dd01eb  confidential_document.txt
2605fb49ec024e24ec018fb0905b768311b207b81db7a4a0dd60fae4ff4f7c28  software_release_v1.0.tar.gz
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  empty_config.json`;

export const BatchVerifier: React.FC = () => {
  const [manifestText, setManifestText] = useState<string>(SAMPLE_MANIFEST);
  const [uploadedFiles, setUploadedFiles] = useState<{ [filename: string]: File }>({});
  const [results, setResults] = useState<ManifestItem[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'PASS' | 'FAIL' | 'MISSING'>('ALL');

  const parseManifest = (): { expectedHash: string; filename: string }[] => {
    const lines = manifestText.split('\n');
    const items: { expectedHash: string; filename: string }[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      const parts = trimmed.split(/\s+/);
      if (parts.length >= 2) {
        const hash = parts[0];
        const name = parts.slice(1).join(' ').replace(/^\*/, '');
        items.push({ expectedHash: hash.toLowerCase(), filename: name });
      }
    }
    return items;
  };

  const runBatchCheck = async (filesMap = uploadedFiles) => {
    const manifestItems = parseManifest();
    const evaluated: ManifestItem[] = [];

    for (const item of manifestItems) {
      const matchingFile = Object.values(filesMap).find(
        (f) => f.name.toLowerCase() === item.filename.toLowerCase()
      );

      if (!matchingFile) {
        evaluated.push({
          expectedHash: item.expectedHash,
          filename: item.filename,
          status: 'MISSING',
        });
      } else {
        try {
          const hashes = await computeFileHashes(matchingFile);
          let calculated = hashes.sha256;
          if (item.expectedHash.length === 32) calculated = hashes.md5;
          if (item.expectedHash.length === 40) calculated = hashes.sha1;
          if (item.expectedHash.length === 128) calculated = hashes.sha512;

          const match = calculated.toLowerCase() === item.expectedHash.toLowerCase();

          evaluated.push({
            expectedHash: item.expectedHash,
            filename: item.filename,
            actualHash: calculated,
            status: match ? 'PASS' : 'FAIL',
          });
        } catch (e) {
          evaluated.push({
            expectedHash: item.expectedHash,
            filename: item.filename,
            status: 'FAIL',
          });
        }
      }
    }

    setResults(evaluated);
  };

  const handleFileUpload = (files: FileList) => {
    const newMap = { ...uploadedFiles };
    for (let i = 0; i < files.length; i++) {
      newMap[files[i].name] = files[i];
    }
    setUploadedFiles(newMap);
    runBatchCheck(newMap);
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

    const demoMap = {
      "confidential_document.txt": file1,
      "software_release_v1.0.tar.gz": file2,
    };

    setUploadedFiles(demoMap);
    await runBatchCheck(demoMap);
  };

  const filteredResults = results.filter((r) => {
    if (filter === 'ALL') return true;
    return r.status === filter;
  });

  const passedCount = results.filter((r) => r.status === 'PASS').length;
  const failedCount = results.filter((r) => r.status === 'FAIL').length;
  const missingCount = results.filter((r) => r.status === 'MISSING').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Manifest Input Section */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileCheck size={22} color="var(--accent-cyan)" /> Batch Manifest Verifier (sha256sum / checksums.txt)
            </h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              Verify entire directories or software distributions against a checksum manifest file.
            </p>
          </div>
          <button className="btn btn-secondary" onClick={loadDemoBatch}>
            <Sparkles size={16} color="var(--accent-cyan)" /> Load Demo Files & Manifest
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
          {/* Manifest Editor */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
              Checksum Manifest (e.g. SHA256SUMS / checksums.txt format):
            </label>
            <textarea
              value={manifestText}
              onChange={(e) => {
                setManifestText(e.target.value);
                runBatchCheck();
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
                }}
              />
              <Upload size={32} color="var(--accent-cyan)" style={{ marginBottom: '8px' }} />
              <div style={{ fontSize: '0.85rem', color: 'white', fontWeight: 600 }}>
                Drop files here or click to select
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                {Object.keys(uploadedFiles).length > 0
                  ? `${Object.keys(uploadedFiles).length} files loaded`
                  : 'Select files matching the manifest'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Audit Summary & Results Table */}
      {results.length > 0 && (
        <div className="glass-panel" style={{ padding: '24px' }}>
          {/* Summary Cards */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '12px' }}>
              <div className="badge badge-info" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
                Total: {results.length} Files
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
            </div>

            {/* Filters */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <Filter size={16} color="var(--text-muted)" />
              {(['ALL', 'PASS', 'FAIL', 'MISSING'] as const).map((f) => (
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
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: 600, color: 'white' }}>{r.filename}</td>
                    <td style={{ padding: '12px 16px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', fontSize: '0.775rem' }}>
                      {r.expectedHash}
                    </td>
                    <td style={{ padding: '12px 16px', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)', fontSize: '0.775rem' }}>
                      {r.actualHash || '—'}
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
