import React from 'react';
import { muted } from './cryptoStyles';

// Each row is a separate scenario.
const ROWS = [
  ['nothing else', 'detected', 'detected', 'detected'],
  ['replaces the stored hash, tag or signature, without any key', 'missed', 'detected', 'detected'],
  ['holds the HMAC key and makes a new tag', 'not applicable', 'missed', 'not applicable'],
  ['replaces the signature and the public key you use', 'not applicable', 'not applicable', 'missed, unless you check the fingerprint through a trusted channel'],
  ["holds the signer's private key", 'not applicable', 'not applicable', 'missed'],
];

export const AttackTable: React.FC = () => (
  <div className="glass-panel" style={{ padding: '24px', overflowX: 'auto' }}>
    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'white', marginBottom: '8px' }}>What each one catches</h3>
    <table style={{ ...muted, width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
      <thead>
        <tr style={{ color: 'white' }}>
          {['The attacker changes the file and...', 'Hash', 'HMAC', 'Signature'].map((title) => (
            <th key={title} style={{ padding: '6px 12px 6px 0' }}>
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((row) => (
          <tr key={row[0]} style={{ borderTop: '1px solid var(--border-color)' }}>
            {row.map((cell, i) => (
              <td key={i} style={{ padding: '6px 12px 6px 0' }}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    <p style={{ ...muted, marginTop: '12px' }}>
      &quot;Detected&quot; assumes a strong hash (not MD5 or SHA-1), a reference value you can trust, and that the check is really run. A
      signature shows that a private key was used, not who used it. Non-repudiation also needs proof of who owns the key (such as a
      certificate), control over the key and a trusted time. This demo provides none of those, and is not legal proof.
    </p>
  </div>
);
