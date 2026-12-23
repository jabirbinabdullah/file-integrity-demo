import React, { useRef, useState } from 'react';
import { PenTool } from 'lucide-react';
import { MAX_SIGN_BYTES, computeHmac, generateHmacKey, hexToBytes, verifyHmac } from '../utils/signing';
import { visibleName } from '../utils/fileSignature';

const muted: React.CSSProperties = { fontSize: '0.85rem', color: 'var(--text-muted)' };
const field: React.CSSProperties = {
  width: '100%',
  padding: '8px',
  borderRadius: '8px',
  border: '1px solid var(--border-color)',
  background: '#0f172a',
  color: 'white',
  fontFamily: 'var(--font-mono, monospace)',
  fontSize: '0.8rem',
  margin: '4px 0 12px',
};

type Outcome = { kind: 'match' | 'mismatch' | 'unchecked' | 'uncreated' | 'done'; text: string };

const BADGE = { match: 'badge-success', mismatch: 'badge-danger', unchecked: 'badge-warning', uncreated: 'badge-warning', done: 'badge-info' } as const;
const LABEL = { match: 'MATCH', mismatch: 'NO MATCH', unchecked: 'NOT CHECKED', uncreated: 'NOT CREATED', done: 'DONE' } as const;

/** Bytes in a key that parses, so a short one can be pointed out. */
function keyLength(keyHex: string): number | null {
  try {
    return hexToBytes(keyHex).length;
  } catch {
    return null;
  }
}

export const SignatureDemo: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [key, setKey] = useState<string>('');
  const [tag, setTag] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Web Crypto cannot be cancelled, so a result is dropped if the inputs changed meanwhile.
  const latestRun = useRef(0);

  const changed = () => {
    latestRun.current++;
    setOutcome(null);
  };

  // busy stays on until the read finishes, so large files are not held in memory twice.
  const run = async (failure: 'unchecked' | 'uncreated', operation: () => Promise<Outcome>) => {
    changed();
    const current = latestRun.current;
    setBusy(true);
    let result: Outcome;
    try {
      result = await operation();
    } catch (err) {
      result = { kind: failure, text: err instanceof Error ? err.message : String(err) };
    }
    setBusy(false);
    if (current === latestRun.current) setOutcome(result);
  };

  const create = () =>
    run('uncreated', async () => {
      if (keyLength(key) === null) throw new Error('The key is not a valid hexadecimal value');
      const current = latestRun.current;
      const computed = await computeHmac(file!, key);
      if (current === latestRun.current) setTag(computed);
      return { kind: 'done', text: 'Tag created for this file with this key.' };
    });

  const verify = () =>
    run('unchecked', async () => {
      if (keyLength(key) === null) throw new Error('The key is not a valid hexadecimal value');
      if (keyLength(tag) === null) throw new Error('The tag is not a valid hexadecimal value');
      return (await verifyHmac(file!, key, tag))
        ? {
            kind: 'match',
            text: 'The file and tag fit this key. Anyone holding the key could have made the tag. This does not show the file was genuine when the tag was made, or when that was.',
          }
        : { kind: 'mismatch', text: 'The tag does not fit. The file, the key or the tag differs; this alone does not say which.' };
    });

  const bytes = keyLength(key);
  const tooLarge = file !== null && file.size > MAX_SIGN_BYTES;
  const ready = file !== null && !tooLarge && key.trim() !== '' && !busy;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'white', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <PenTool size={20} color="var(--accent-cyan)" /> HMAC &amp; Signatures
        </h2>
        <p style={{ ...muted, marginBottom: '16px' }}>
          A hash alone can be replaced along with the file. An HMAC also needs a secret key, so someone without the key cannot make
          a new tag. It does not show which key holder made it, so it gives no non-repudiation. Demo keys only.
        </p>

        <input
          type="file"
          ref={inputRef}
          style={{ display: 'none' }}
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = ''; // an edited file with the same name must be read again
            if (!picked) return;
            changed();
            setFile(picked);
          }}
        />
        <div style={{ ...muted, marginBottom: '16px' }}>
          <button className="btn btn-secondary" onClick={() => inputRef.current?.click()}>
            Choose file
          </button>{' '}
          {file ? (
            <bdo dir="ltr" style={{ direction: 'ltr', unicodeBidi: 'bidi-override', overflowWrap: 'anywhere' }}>
              {visibleName(file.name)}
            </bdo>
          ) : (
            'none chosen (up to 200 MB)'
          )}
          {tooLarge && (
            <div role="alert" style={{ color: '#fb7185', marginTop: '8px' }}>
              This file is larger than the 200 MB limit of this tab.
            </div>
          )}
        </div>

        <label style={muted}>
          HMAC-SHA-256 key (hex). Share it over a secret channel only.
          <input
            style={field}
            value={key}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => {
              changed();
              setKey(e.target.value);
            }}
          />
        </label>
        {bytes !== null && bytes < 32 && (
          <p style={{ ...muted, color: '#fbbf24', marginBottom: '12px' }}>This key is only {bytes} bytes; short keys can be guessed. Use 32.</p>
        )}
        <label style={muted}>
          Tag (hex)
          <input
            style={field}
            value={tag}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => {
              changed();
              setTag(e.target.value);
            }}
          />
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button
            className="btn btn-secondary"
            onClick={() => {
              changed();
              setKey(generateHmacKey());
              setTag('');
            }}
          >
            Generate key
          </button>
          <button className="btn btn-primary" disabled={!ready} onClick={create}>
            Create tag
          </button>
          <button className="btn btn-primary" disabled={!ready || tag.trim() === ''} onClick={verify}>
            Verify tag
          </button>
        </div>

        {busy && <p style={{ ...muted, marginTop: '12px' }}>Working...</p>}
        <div role="status" style={{ marginTop: '12px', color: 'white', fontSize: '0.9rem' }}>
          {outcome && (
            <>
              <span className={`badge ${BADGE[outcome.kind]}`}>{LABEL[outcome.kind]}</span> {outcome.text}
            </>
          )}
        </div>
        <p style={{ ...muted, marginTop: '16px', overflowWrap: 'anywhere' }}>
          Check outside the app: <code>openssl dgst -sha256 -mac HMAC -macopt hexkey:KEY FILE</code>
          . Demo keys only: the command stays in your shell history.
        </p>
      </div>
    </div>
  );
};
