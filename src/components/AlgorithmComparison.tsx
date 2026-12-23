import React from 'react';
import { Award } from 'lucide-react';
import { CollisionDemo } from './CollisionDemo';

export const AlgorithmComparison: React.FC = () => {
  const algos = [
    {
      name: 'MD5',
      type: 'Hash',
      reversible: 'No',
      bits: '128 bits (32 hex chars)',
      speed: '⚡⚡⚡ Very Fast',
      security: '⚠️ Cryptographically Broken',
      status: 'Broken (Collisions Found)',
      useCase: 'Fast checksum for accidental corruption, legacy file verification, non-security duplicate detection.',
      badge: 'badge-danger',
    },
    {
      name: 'SHA-1',
      type: 'Hash',
      reversible: 'No',
      bits: '160 bits (40 hex chars)',
      speed: '⚡⚡ Fast',
      security: '⚠️ Weak / Deprecated',
      status: 'SHAttered Attack (2017)',
      useCase: 'Legacy Git commit hashing, older SSL certificates (deprecated by NIST in 2011).',
      badge: 'badge-warning',
    },
    {
      name: 'SHA-256',
      type: 'Hash',
      reversible: 'No',
      bits: '256 bits (64 hex chars)',
      speed: '⚡ Balanced',
      security: '✅ Highly Secure',
      status: 'Industry Standard (NIST FIPS 180-4)',
      useCase: 'Modern file integrity verification, SSL/TLS certificates, Bitcoin / Blockchain, Linux ISO verification.',
      badge: 'badge-success',
    },
    {
      name: 'SHA-512',
      type: 'Hash',
      reversible: 'No',
      bits: '512 bits (128 hex chars)',
      speed: '⚡ Fast on 64-bit CPUs',
      security: '🛡️ Maximum Security',
      status: 'Ultra High Security',
      useCase: 'High-security applications, password hashing (PBKDF2/Argon2 inner rounds), financial audit logs.',
      badge: 'badge-info',
    },
    {
      name: 'CRC-32',
      type: 'Hash',
      reversible: 'No',
      bits: '32 bits (8 hex chars)',
      speed: '⚡⚡⚡⚡ Instant',
      security: '❌ Non-Cryptographic',
      status: 'Error Detection Only',
      useCase: 'Ethernet frames, ZIP archive headers, PNG image chunk checksums (detects random bit rot only, trivial to forge).',
      badge: 'badge-warning',
    },
    {
      name: 'AES-256-GCM',
      type: 'Encryption',
      reversible: 'Yes (with key)',
      bits: '256-bit key, 128-bit auth tag',
      speed: '⚡⚡⚡ Very Fast (HW-accelerated)',
      security: '✅ Highly Secure',
      status: 'Industry Standard (NIST FIPS 197)',
      useCase: 'Hiding message/file contents (confidentiality) — decryptable back to the exact original by whoever holds the key. See the Encryption Demo tab.',
      badge: 'badge-success',
    },
  ];

  return (
    <>
      <CollisionDemo />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'white', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Award size={22} color="var(--accent-purple)" /> Hashing Algorithms Comparison Matrix
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Compare digest length, computational speed, collision resistance, and security recommendations across MD5 and SHA families — plus AES-256-GCM encryption, included deliberately so the <strong>Type</strong> and <strong>Reversible?</strong> columns make the hash-vs-encryption distinction impossible to miss.
          </p>
        </div>

        <div className="glass-panel" style={{ padding: '24px', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '12px 16px' }}>Algorithm</th>
                <th style={{ padding: '12px 16px' }}>Type</th>
                <th style={{ padding: '12px 16px' }}>Reversible?</th>
                <th style={{ padding: '12px 16px' }}>Digest / Key Size</th>
                <th style={{ padding: '12px 16px' }}>Security Rating</th>
                <th style={{ padding: '12px 16px' }}>Speed</th>
                <th style={{ padding: '12px 16px' }}>Primary Use Case</th>
              </tr>
            </thead>
            <tbody>
              {algos.map((item, idx) => (
                <tr
                  key={item.name}
                  style={{
                    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                    background:
                      item.type === 'Encryption'
                        ? 'rgba(168, 85, 247, 0.08)'
                        : idx % 2 === 0
                        ? 'rgba(15, 23, 42, 0.3)'
                        : 'transparent',
                  }}
                >
                  <td style={{ padding: '14px 16px', fontWeight: 700, color: 'white' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {item.name}
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <span className={`badge ${item.type === 'Encryption' ? 'badge-info' : 'badge-success'}`}>
                      {item.type}
                    </span>
                  </td>
                  <td style={{ padding: '14px 16px', fontWeight: 600, color: item.reversible === 'No' ? 'var(--text-main)' : 'var(--accent-purple)' }}>
                    {item.reversible}
                  </td>
                  <td style={{ padding: '14px 16px', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)', fontSize: '0.8rem' }}>
                    {item.bits}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <span className={`badge ${item.badge}`}>{item.security}</span>
                  </td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-main)' }}>{item.speed}</td>
                  <td style={{ padding: '14px 16px', color: 'var(--text-muted)', fontSize: '0.825rem', maxWidth: '350px' }}>
                    {item.useCase}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Explanatory Callout Box */}
        <div className="glass-panel" style={{ padding: '20px', background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.3)' }}>
          <h4 style={{ color: 'var(--accent-blue)', fontWeight: 700, marginBottom: '8px' }}>
            💡 Why is MD5 still used if it is broken?
          </h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: '1.6' }}>
            MD5 is broken for <em>adversarial security</em> (an attacker can intentionally craft two different files with identical MD5 hashes, known as a collision attack). However, for detecting <em>accidental bit flips</em> during network file downloads or disk transfers, MD5 remains extremely fast and widely supported. For security-critical integrity checks, always use <strong>SHA-256</strong> or <strong>SHA-512</strong>.
          </p>
        </div>

        {/* Hash vs Encryption Callout Box */}
        <div className="glass-panel" style={{ padding: '20px', background: 'rgba(168, 85, 247, 0.08)', border: '1px solid rgba(168, 85, 247, 0.3)' }}>
          <h4 style={{ color: 'var(--accent-purple)', fontWeight: 700, marginBottom: '8px' }}>
            💡 Notice the "Reversible?" column
          </h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: '1.6' }}>
            Every hash (MD5, SHA-1, SHA-256, SHA-512, CRC-32) is marked <strong>No</strong>: a digest is not encryption, and no
            key turns it back into the data. Short or guessable inputs, such as passwords, can still be found by trying
            candidates, and CRC-32 is only an error check. <strong>AES-256-GCM</strong> is the odd one out at
            <strong> Yes (with key)</strong>: it is an encryption algorithm, built so that whoever holds the password/key
            can turn the ciphertext back into the exact original message. Try it in the <strong>Encryption Demo</strong> tab.
          </p>
        </div>
      </div>
    </>
  );
};
