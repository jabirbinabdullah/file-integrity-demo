import React, { useState } from 'react';
import { KeyRound, Lock, Unlock, RefreshCcw, ShieldAlert } from 'lucide-react';
import { encryptText, decryptText, type EncryptedPayload } from '../utils/encryptionUtils';
import { computeStringHashes } from '../utils/hashUtils';

const SAMPLE_MESSAGE = 'The treasure map is buried under the old oak tree.';

export const EncryptionSandbox: React.FC = () => {
  const [plaintext, setPlaintext] = useState<string>(SAMPLE_MESSAGE);
  const [encryptPassword, setEncryptPassword] = useState<string>('correct-horse-battery-staple');
  const [payload, setPayload] = useState<EncryptedPayload | null>(null);
  const [isTampered, setIsTampered] = useState<boolean>(false);
  const [encryptCount, setEncryptCount] = useState<number>(0);

  const [decryptPassword, setDecryptPassword] = useState<string>('');
  const [decryptResult, setDecryptResult] = useState<string | null>(null);
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);

  const [sameMessageHash, setSameMessageHash] = useState<string>('');

  const runEncrypt = async () => {
    const result = await encryptText(plaintext, encryptPassword);
    setPayload(result);
    setIsTampered(false);
    setEncryptCount((c) => c + 1);
    setDecryptResult(null);
    setDecryptError(null);

    // Side-by-side contrast: hash the same plaintext too (deterministic, no key).
    const hashes = await computeStringHashes(plaintext);
    setSameMessageHash(hashes.sha256);
  };

  const tamperCiphertext = () => {
    if (!payload) return;
    // Flip one base64 character to simulate bit-tampering in transit.
    const chars = payload.ciphertext.split('');
    const idx = Math.floor(chars.length / 2);
    chars[idx] = chars[idx] === 'A' ? 'B' : 'A';
    setPayload({ ...payload, ciphertext: chars.join('') });
    setIsTampered(true);
    setDecryptResult(null);
    setDecryptError(null);
  };

  const runDecrypt = async () => {
    if (!payload) return;
    setIsDecrypting(true);
    setDecryptResult(null);
    setDecryptError(null);
    try {
      const plain = await decryptText(payload, decryptPassword);
      setDecryptResult(plain);
    } catch {
      setDecryptError(
        isTampered
          ? 'Decryption failed: the authentication tag did not verify. The ciphertext was tampered with in transit.'
          : 'Decryption failed: wrong password, or the ciphertext/salt/IV do not match. Encryption only reverses with the exact key.'
      );
    } finally {
      setIsDecrypting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Intro Panel */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'white', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <KeyRound size={22} color="var(--accent-purple)" /> Encryption Demo (AES-256-GCM)
        </h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Unlike hashing, <strong>encryption is a two-way street</strong>: anyone holding the correct password/key can run
          it backwards and recover the exact original message. It also needs a secret (the password) that hashing never
          uses, and the same message encrypted twice produces <strong>different</strong> ciphertext each time — the
          opposite of a hash, which always produces the same digest.
        </p>
      </div>

      {/* Encrypt Panel */}
      <div className="glass-panel" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Lock size={18} color="var(--accent-cyan)" />
          <span style={{ fontWeight: 600, color: 'white', fontSize: '0.95rem' }}>1. Encrypt a Message</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '16px' }}>
          <div>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Plaintext Message</label>
            <textarea
              value={plaintext}
              onChange={(e) => setPlaintext(e.target.value)}
              style={{
                width: '100%',
                height: '90px',
                marginTop: '6px',
                background: '#090d16',
                padding: '12px',
                borderRadius: '8px',
                color: 'white',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.825rem',
                border: '1px solid rgba(255,255,255,0.1)',
                resize: 'none',
                outline: 'none',
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Encryption Password (the "key")</label>
            <input
              type="text"
              value={encryptPassword}
              onChange={(e) => setEncryptPassword(e.target.value)}
              style={{
                width: '100%',
                marginTop: '6px',
                background: '#090d16',
                padding: '12px',
                borderRadius: '8px',
                color: 'white',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.825rem',
                border: '1px solid rgba(255,255,255,0.1)',
                outline: 'none',
              }}
            />
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px', lineHeight: '1.4' }}>
              A hash function never takes a password — there is nothing to unlock. Encryption always needs one.
            </p>
          </div>
        </div>

        <button className="btn btn-primary" onClick={runEncrypt} style={{ marginTop: '16px' }}>
          <Lock size={14} /> Encrypt Message
        </button>

        {payload && (
          <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <FieldRow label="Ciphertext (base64)" value={payload.ciphertext} highlight={isTampered} />
            <FieldRow label="IV (random, per encryption)" value={payload.iv} />
            <FieldRow label="Salt (random, per encryption)" value={payload.salt} />

            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Encrypted {encryptCount} time{encryptCount === 1 ? '' : 's'} so far — click "Encrypt Message" again
              without changing anything and compare the ciphertext: it will be different every time, because the IV
              and salt are freshly randomized. Compare that to the <strong>SHA-256 hash</strong> of the same plaintext,
              which is always identical:
            </div>
            <FieldRow label="SHA-256 hash of the same plaintext (deterministic)" value={sameMessageHash} mono accent="var(--accent-emerald)" />

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
              <button className="btn btn-secondary" onClick={() => setPayload({ ...payload })}>
                <RefreshCcw size={14} /> Re-render
              </button>
              <button className="btn btn-accent" onClick={tamperCiphertext}>
                <ShieldAlert size={14} /> Tamper 1 Character in Ciphertext
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Decrypt Panel */}
      {payload && (
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Unlock size={18} color="var(--accent-emerald)" />
            <span style={{ fontWeight: 600, color: 'white', fontSize: '0.95rem' }}>2. Decrypt It Back</span>
          </div>

          <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
            Try the correct password to recover the original plaintext exactly. Then try a wrong password, and try
            decrypting after tampering the ciphertext above — both should fail, but recovering the message with the
            <em> right</em> key is the whole point: this is impossible with a hash.
          </p>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="Enter password to decrypt"
              value={decryptPassword}
              onChange={(e) => setDecryptPassword(e.target.value)}
              style={{
                flex: '1 1 240px',
                background: '#090d16',
                padding: '12px',
                borderRadius: '8px',
                color: 'white',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.825rem',
                border: '1px solid rgba(255,255,255,0.1)',
                outline: 'none',
              }}
            />
            <button className="btn btn-primary" onClick={runDecrypt} disabled={isDecrypting}>
              <Unlock size={14} /> Decrypt
            </button>
            <button className="btn btn-secondary" onClick={() => setDecryptPassword(encryptPassword)}>
              Use Correct Password
            </button>
          </div>

          {decryptResult !== null && (
            <div
              style={{
                marginTop: '16px',
                padding: '14px',
                borderRadius: '10px',
                background: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
              }}
            >
              <div style={{ fontSize: '0.75rem', color: '#34d399', fontWeight: 600, marginBottom: '6px' }}>
                ✅ Decrypted successfully — original message recovered exactly:
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: 'white', wordBreak: 'break-word' }}>
                {decryptResult}
              </div>
            </div>
          )}

          {decryptError && (
            <div
              style={{
                marginTop: '16px',
                padding: '14px',
                borderRadius: '10px',
                background: 'rgba(244, 63, 94, 0.08)',
                border: '1px solid rgba(244, 63, 94, 0.3)',
                fontSize: '0.825rem',
                color: '#fb7185',
              }}
            >
              ❌ {decryptError}
            </div>
          )}
        </div>
      )}

      {/* Explanatory Callout */}
      <div className="glass-panel" style={{ padding: '20px', background: 'rgba(168, 85, 247, 0.08)', border: '1px solid rgba(168, 85, 247, 0.3)' }}>
        <h4 style={{ color: 'var(--accent-purple)', fontWeight: 700, marginBottom: '8px' }}>
          💡 Hash vs. Encryption, in one sentence
        </h4>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: '1.6' }}>
          A <strong>hash</strong> turns a file into a fixed-length fingerprint so you can <em>check</em> it against
          a trusted reference — and there is no key, no way back to the original data. <strong>Encryption</strong> turns data into
          ciphertext so you can <em>hide</em> its contents from anyone without the key — and it is explicitly designed
          to be reversed by whoever holds that key.
        </p>
      </div>
    </div>
  );
};

const FieldRow: React.FC<{ label: string; value: string; mono?: boolean; highlight?: boolean; accent?: string }> = ({
  label,
  value,
  highlight,
  accent,
}) => (
  <div>
    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px' }}>{label}</div>
    <div
      style={{
        fontFamily: 'var(--font-mono)',
        fontSize: '0.75rem',
        color: highlight ? '#fb7185' : accent || 'var(--accent-cyan)',
        wordBreak: 'break-all',
        background: '#090d16',
        padding: '10px 12px',
        borderRadius: '8px',
        border: highlight ? '1px solid rgba(244, 63, 94, 0.4)' : '1px solid rgba(255,255,255,0.05)',
      }}
    >
      {value}
    </div>
  </div>
);
