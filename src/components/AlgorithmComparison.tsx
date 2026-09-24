import React from 'react';
import { Award } from 'lucide-react';

export const AlgorithmComparison: React.FC = () => {
  const algos = [
    {
      name: 'MD5',
      bits: '128 bits (32 hex chars)',
      speed: '⚡⚡⚡ Very Fast',
      security: '⚠️ Cryptographically Broken',
      status: 'Broken (Collisions Found)',
      useCase: 'Fast checksum for accidental corruption, legacy file verification, non-security duplicate detection.',
      badge: 'badge-danger',
    },
    {
      name: 'SHA-1',
      bits: '160 bits (40 hex chars)',
      speed: '⚡⚡ Fast',
      security: '⚠️ Weak / Deprecated',
      status: 'SHAttered Attack (2017)',
      useCase: 'Legacy Git commit hashing, older SSL certificates (deprecated by NIST in 2011).',
      badge: 'badge-warning',
    },
    {
      name: 'SHA-256',
      bits: '256 bits (64 hex chars)',
      speed: '⚡ Balanced',
      security: '✅ Highly Secure',
      status: 'Industry Standard (NIST FIPS 180-4)',
      useCase: 'Modern file integrity verification, SSL/TLS certificates, Bitcoin / Blockchain, Linux ISO verification.',
      badge: 'badge-success',
    },
    {
      name: 'SHA-512',
      bits: '512 bits (128 hex chars)',
      speed: '⚡ Fast on 64-bit CPUs',
      security: '🛡️ Maximum Security',
      status: 'Ultra High Security',
      useCase: 'High-security applications, password hashing (PBKDF2/Argon2 inner rounds), financial audit logs.',
      badge: 'badge-info',
    },
    {
      name: 'CRC-32',
      bits: '32 bits (8 hex chars)',
      speed: '⚡⚡⚡⚡ Instant',
      security: '❌ Non-Cryptographic',
      status: 'Error Detection Only',
      useCase: 'Ethernet frames, ZIP archive headers, PNG image chunk checksums (detects random bit rot only, trivial to forge).',
      badge: 'badge-warning',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'white', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Award size={22} color="var(--accent-purple)" /> Hashing Algorithms Comparison Matrix
        </h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Compare digest length, computational speed, collision resistance, and security recommendations across MD5 and SHA families.
        </p>
      </div>

      <div className="glass-panel" style={{ padding: '24px', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
              <th style={{ padding: '12px 16px' }}>Algorithm</th>
              <th style={{ padding: '12px 16px' }}>Digest Size</th>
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
                  background: idx % 2 === 0 ? 'rgba(15, 23, 42, 0.3)' : 'transparent',
                }}
              >
                <td style={{ padding: '14px 16px', fontWeight: 700, color: 'white' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {item.name}
                  </div>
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
    </div>
  );
};
