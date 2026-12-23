import React, { useEffect, useRef, useState } from 'react';
import { Split } from 'lucide-react';
import { COLLISION_PAIRS, collisionFiles, type CollisionPair } from '../utils/collisionSamples';
import { compareBytes, type ByteDiff } from '../utils/byteDiff';
import { computeFileHashes, type HashResult } from '../utils/hashUtils';
import { toHexRows, visibleName } from '../utils/fileSignature';

const WINDOW_BYTES = 256;
const ALGORITHMS = [
  ['md5', 'MD5'],
  ['sha1', 'SHA-1'],
  ['sha256', 'SHA-256'],
  ['sha512', 'SHA-512'],
] as const;

// Keeps a filename's characters in their stored order.
const nameStyle: React.CSSProperties = { direction: 'ltr', unicodeBidi: 'bidi-override', overflowWrap: 'anywhere' };
const muted: React.CSSProperties = { fontSize: '0.85rem', color: 'var(--text-muted)' };
const changed: React.CSSProperties = { color: '#fbbf24', fontWeight: 700, textDecoration: 'underline' };

interface Result {
  files: [File, File];
  hashes: [HashResult, HashResult];
  diff: ByteDiff;
  start: number;
  bytes: [Uint8Array, Uint8Array];
}

export const CollisionDemo: React.FC = () => {
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<[File | null, File | null]>([null, null]);
  const [pairId, setPairId] = useState<CollisionPair['id'] | null>(null);
  const [suffix, setSuffix] = useState<string>('');
  const [appended, setAppended] = useState<string>('');
  const inputs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  const source = useRef<[File, File] | null>(null);
  const currentRun = useRef<AbortController | null>(null);

  useEffect(() => () => currentRun.current?.abort(), []);

  const cancel = () => {
    currentRun.current?.abort();
    setResult(null); // never show the previous pair's results
    setError(null);
    setBusy(false);
    setAppended('');
  };

  const compare = async (originals: [File, File], extra = '') => {
    cancel();
    const run = new AbortController();
    currentRun.current = run;
    source.current = originals;
    setBusy(true);
    setAppended(extra);
    const files = (extra ? originals.map((f) => new File([f, extra], f.name)) : originals) as [File, File];

    try {
      const diff = await compareBytes(files[0], files[1], run.signal);
      // One at a time, so two large files are not hashed at once.
      const first = await computeFileHashes(files[0], undefined, run.signal);
      const second = await computeFileHashes(files[1], undefined, run.signal);
      // The view starts one row before the first difference.
      const start = Math.max(0, Math.floor((diff.first ?? 0) / 16) * 16 - 16);
      const bytes = (await Promise.all(files.map(async (f) => new Uint8Array(await f.slice(start, start + WINDOW_BYTES).arrayBuffer())))) as [
        Uint8Array,
        Uint8Array,
      ];
      if (run.signal.aborted) return;
      // Both reads must agree, or a file changed between them.
      if ((diff.count === 0) !== (first.sha256 === second.sha256)) throw new Error('A file changed while it was being read');
      setResult({ files, hashes: [first, second], diff, start, bytes });
      setBusy(false);
    } catch (err) {
      if (run.signal.aborted) return;
      setError(`Could not compare these files: ${err instanceof Error ? err.message : String(err)}`);
      setBusy(false);
    }
  };

  const loadPair = (pair: CollisionPair) => {
    setPairId(pair.id);
    setPicked([null, null]);
    compare(collisionFiles(pair));
  };

  const pick = (side: 0 | 1, file: File) => {
    const next: [File | null, File | null] = [...picked];
    next[side] = file;
    setPicked(next);
    setPairId(null);
    if (next[0] && next[1]) compare([next[0], next[1]]);
    else {
      cancel();
      source.current = null;
    }
  };

  const same = (key: keyof HashResult) => result !== null && result.hashes[0][key] === result.hashes[1][key];

  const verdict = () => {
    if (!result) return '';
    if (result.diff.count === 0) return 'The two files have the same content, so this is not a collision.';
    const matching = ALGORITHMS.filter(([key]) => same(key)).map(([, label]) => label);
    return matching.length
      ? `Collision: the files are different, but their ${matching.join(' and ')} hashes are the same.`
      : 'The files are different, and every hash tells them apart.';
  };

  const hexView = (side: 0 | 1) => {
    const other = result!.bytes[side === 0 ? 1 : 0];
    const own = result!.bytes[side];
    return toHexRows(own, result!.start).map((row, r) => (
      <div key={row.offset}>
        {row.offset}{'  '}
        {row.hex.split(' ').map((byte, i) => (
          <span key={i} style={own[r * 16 + i] !== other[r * 16 + i] ? changed : undefined}>
            {byte}{' '}
          </span>
        ))}
      </div>
    ));
  };

  return (
    <div className="glass-panel" style={{ padding: '24px', marginBottom: '24px' }}>
      <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'white', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Split size={20} color="var(--accent-cyan)" /> Collision Demo
      </h2>
      <p style={{ ...muted, marginBottom: '12px' }}>
        A <strong>collision</strong> is two different inputs with the same hash, both prepared by the attacker. This is not a
        second preimage (matching a file that already exists) or a preimage (finding an input for a given hash); neither is
        practical for MD5 or SHA-1. Both are still unfit for new evidence: whoever creates a file can prepare a colliding
        pair before it is hashed and swap them later, so use SHA-256. The sample pairs are published ones; nothing is
        generated here.
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
        {COLLISION_PAIRS.map((pair) => (
          <button key={pair.id} className={`btn ${pairId === pair.id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => loadPair(pair)}>
            {pair.title}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginBottom: '8px' }}>
        {([0, 1] as const).map((side) => {
          const letter = side === 0 ? 'A' : 'B';
          return (
            <div key={side} style={muted}>
              {/* The native control is hidden: it shows raw names and keeps them after a sample is loaded. */}
              <input
                type="file"
                ref={inputs[side]}
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = ''; // the same file can be picked again
                  if (file) pick(side, file);
                }}
              />
              <button className="btn btn-secondary" onClick={() => inputs[side].current?.click()}>
                Choose file {letter}
              </button>{' '}
              {picked[side] ? <bdo dir="ltr" style={nameStyle}>{visibleName(picked[side].name)}</bdo> : 'none chosen'}
            </div>
          );
        })}
      </div>
      <p style={muted}>Your own files: up to 200 MB each.</p>

      {busy && <p style={muted}>Comparing...</p>}
      {error && (
        <div role="alert" style={{ color: '#fb7185', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}
      <div role="status" style={{ color: 'white', fontWeight: 600, margin: '12px 0' }}>{verdict()}</div>

      {result && (
        <div data-testid="collision-result">
          <form
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '16px' }}
            onSubmit={(e) => {
              e.preventDefault();
              if (source.current) compare(source.current, suffix);
            }}
          >
            <label style={muted}>
              Append the same text to both files:{' '}
              <input
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
                style={{ padding: '8px', borderRadius: '8px', border: '1px solid var(--border-color)', background: '#0f172a', color: 'white' }}
              />
            </label>
            <button className="btn btn-secondary" type="submit">
              Append and compare
            </button>
            {appended && <span style={{ ...muted, overflowWrap: 'anywhere' }}>Appended: "{visibleName(appended)}"</span>}
          </form>

          {ALGORITHMS.map(([key, label]) => (
            <div key={key} style={{ marginBottom: '10px' }}>
              <span style={{ color: 'white', fontWeight: 600, marginRight: '8px' }}>{label}</span>
              <span className={`badge ${same(key) ? 'badge-warning' : 'badge-info'}`}>{same(key) ? 'SAME' : 'DIFFERENT'}</span>
              {result.hashes.map((hashes, i) => (
                <div key={i} style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '0.75rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                  {i === 0 ? 'A' : 'B'}: {hashes[key]}
                </div>
              ))}
            </div>
          ))}

          <p style={{ ...muted, margin: '16px 0 8px' }}>
            {result.diff.count === 0
              ? `No differing bytes. Size: ${result.files[0].size.toLocaleString('en-US')} bytes.`
              : `${result.diff.count.toLocaleString('en-US')} differing bytes, offsets 0x${result.diff.first!.toString(16)} to 0x${result.diff.last!.toString(16)}. Sizes: A ${result.files[0].size.toLocaleString('en-US')}, B ${result.files[1].size.toLocaleString('en-US')} bytes. Differing bytes are underlined; up to ${WINDOW_BYTES} bytes from just before the first one are shown.`}
          </p>
          <div role="region" aria-label="Byte comparison" tabIndex={0} style={{ display: 'flex', gap: '32px', overflow: 'auto', maxHeight: '360px' }}>
            {([0, 1] as const).map((side) => (
              <div key={side} style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'pre' }}>
                <div style={{ color: 'white' }}>{side === 0 ? 'A' : 'B'}</div>
                {hexView(side)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
