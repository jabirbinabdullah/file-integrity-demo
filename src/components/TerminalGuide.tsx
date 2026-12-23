import React, { useState } from 'react';
import { Terminal, Copy, Check, Play } from 'lucide-react';
import { copyText } from '../utils/clipboard';

export const TerminalGuide: React.FC = () => {
  const [selectedPlatform, setSelectedPlatform] = useState<'linux' | 'macos' | 'powershell' | 'certutil' | 'python' | 'node'>('linux');
  const [fileName, setFileName] = useState<string>('ubuntu-24.04-desktop-amd64.iso');
  const [algo, setAlgo] = useState<'sha256' | 'md5'>('sha256');
  const [copied, setCopied] = useState<boolean>(false);
  const [copyFailed, setCopyFailed] = useState<boolean>(false);

  const getCommandSnippet = () => {
    switch (selectedPlatform) {
      case 'linux':
        return algo === 'sha256'
          ? `# Calculate SHA-256 hash\nsha256sum ${fileName}\n\n# Verify against manifest file\nsha256sum -c checksums.sha256`
          : `# Calculate MD5 hash\nmd5sum ${fileName}\n\n# Verify against manifest file\nmd5sum -c checksums.md5`;
      case 'macos':
        return algo === 'sha256'
          ? `# macOS native shasum\nshasum -a 256 ${fileName}\n\n# Verify manifest\nshasum -a 256 -c checksums.txt`
          : `# macOS native md5\nmd5 ${fileName}`;
      case 'powershell':
        return algo === 'sha256'
          ? `# Windows PowerShell 5.1+\nGet-FileHash -Path .\\${fileName} -Algorithm SHA256\n\n# Compare directly\n(Get-FileHash .\\${fileName} -Algorithm SHA256).Hash -eq "EXPECTED_HASH_HERE"`
          : `# Windows PowerShell MD5\nGet-FileHash -Path .\\${fileName} -Algorithm MD5`;
      case 'certutil':
        return algo === 'sha256'
          ? `:: Windows Command Prompt (CMD)\nCertUtil -hashfile ${fileName} SHA256`
          : `:: Windows Command Prompt (CMD)\nCertUtil -hashfile ${fileName} MD5`;
      case 'python':
        return `import hashlib\n\ndef check_integrity(filepath, expected_hash):\n    hasher = hashlib.${algo}()\n    with open(filepath, "rb") as f:\n        for chunk in iter(lambda: f.read(65536), b""):\n            hasher.update(chunk)\n    calculated = hasher.hexdigest()\n    print(f"Calculated: {calculated}")\n    return calculated.lower() == expected_hash.lower()\n\n# Usage:\nmatch = check_integrity("${fileName}", "EXPECTED_HASH_HERE")\nprint(f"Integrity Valid: {match}")`;
      case 'node':
        return `const fs = require('fs');\nconst crypto = require('crypto');\n\nfunction verifyFile(filePath, expectedHash) {\n  const hash = crypto.createHash('${algo}');\n  const stream = fs.createReadStream(filePath);\n  \n  stream.on('data', data => hash.update(data));\n  stream.on('end', () => {\n    const digest = hash.digest('hex');\n    console.log('${algo.toUpperCase()} Hash:', digest);\n    console.log('Match:', digest.toLowerCase() === expectedHash.toLowerCase());\n  });\n}\n\nverifyFile('${fileName}', 'EXPECTED_HASH_HERE');`;
    }
  };

  const copyCommand = async () => {
    setCopied(false);
    const ok = await copyText(getCommandSnippet());
    setCopyFailed(!ok);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'white', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Terminal size={22} color="var(--accent-cyan)" /> Command Line & Code Snippets Generator
        </h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Generate copyable commands for Linux, macOS, Windows PowerShell, CMD, Python, and Node.js.
        </p>

        {/* Builder Inputs */}
        <div style={{ display: 'flex', gap: '16px', marginTop: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px' }}>File Name</label>
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: '6px',
                background: '#090d16',
                border: '1px solid var(--border-color)',
                color: 'white',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.85rem',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Algorithm</label>
            <select
              value={algo}
              onChange={(e) => setAlgo(e.target.value as 'sha256' | 'md5')}
              style={{
                padding: '8px 12px',
                borderRadius: '6px',
                background: '#090d16',
                border: '1px solid var(--border-color)',
                color: 'white',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.85rem',
              }}
            >
              <option value="sha256">SHA-256 (Recommended)</option>
              <option value="md5">MD5</option>
            </select>
          </div>
        </div>
      </div>

      {/* Platform Selector & Code Output */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
          {[
            { id: 'linux', label: 'Linux (sha256sum / md5sum)' },
            { id: 'macos', label: 'macOS Terminal' },
            { id: 'powershell', label: 'Windows PowerShell' },
            { id: 'certutil', label: 'Windows CMD (CertUtil)' },
            { id: 'python', label: 'Python (hashlib)' },
            { id: 'node', label: 'Node.js (crypto)' },
          ].map((item) => (
            <button
              key={item.id}
              className={`btn ${selectedPlatform === item.id ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSelectedPlatform(item.id as any)}
              style={{ padding: '8px 14px', fontSize: '0.825rem' }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {copyFailed && (
          <div role="alert" style={{ marginBottom: '8px', color: '#fb7185', fontSize: '0.85rem' }}>
            Copy failed. The clipboard still holds its previous content, so select the text and copy it manually.
          </div>
        )}

        {/* Code Snippet Container */}
        <div style={{ position: 'relative' }}>
          <pre
            style={{
              background: '#090d16',
              padding: '20px',
              borderRadius: '12px',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.85rem',
              color: 'var(--accent-cyan)',
              border: '1px solid var(--border-color)',
              overflowX: 'auto',
              lineHeight: '1.6',
            }}
          >
            {getCommandSnippet()}
          </pre>
          <button
            className="btn btn-secondary"
            onClick={copyCommand}
            style={{ position: 'absolute', top: '12px', right: '12px', padding: '6px 12px' }}
          >
            {copied ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
            {copied ? 'Copied!' : 'Copy Code'}
          </button>
        </div>
      </div>

      {/* Included Local CLI Demo Scripts Section */}
      <div className="glass-panel" style={{ padding: '20px', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
        <h4 style={{ color: '#34d399', fontWeight: 700, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Play size={16} /> Pre-configured CLI Scripts Included in Codebase
        </h4>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
          You can also run the included Python and Bash integrity scripts directly in terminal:
        </p>
        <div style={{ background: '#090d16', padding: '12px 16px', borderRadius: '8px', fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'white' }}>
          <div># Run Python CLI Integrity Demo</div>
          <div style={{ color: 'var(--accent-cyan)', marginBottom: '8px' }}>python3 scripts/verify_integrity.py</div>
          <div># Run Bash Shell Integrity Demo</div>
          <div style={{ color: 'var(--accent-cyan)' }}>./scripts/verify_integrity.sh</div>
        </div>
      </div>
    </div>
  );
};
