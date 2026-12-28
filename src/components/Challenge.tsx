import React, { useState } from 'react';
import { Puzzle } from 'lucide-react';
import { EVIDENCE_FILES, MANIFESTS, PUBLIC_KEY_PEM, signatureBytes } from '../utils/challengeCase';
import { CONCLUSIONS, isComplete, score, type Answers, type ManifestChoice, type Status, type TypeFit } from '../utils/challengeScore';
import { download } from '../utils/download';
import { field, muted } from './cryptoStyles';

const EMPTY: Answers = { status: {}, type: {}, ticked: [] };

// Kept outside the component: students switch tabs to inspect the files. A reload clears it.
let saved: { answers: Answers; submitted: boolean } = { answers: EMPTY, submitted: false };

const DOWNLOADS: { name: string; data: () => BlobPart }[] = [
  ...EVIDENCE_FILES.map((f) => ({ name: f.name, data: f.content })),
  ...MANIFESTS.map((m) => ({ name: m.name, data: () => m.text })),
  { name: 'manifest.sig', data: signatureBytes },
  { name: 'public.pem', data: () => PUBLIC_KEY_PEM },
];

const panel: React.CSSProperties = { padding: '24px' };
const heading: React.CSSProperties = { fontSize: '1.1rem', fontWeight: 700, color: 'white', marginBottom: '12px' };

export const Challenge: React.FC = () => {
  const [state, setState] = useState(saved);
  const { answers, submitted } = state;

  const update = (next: typeof saved) => {
    saved = next;
    setState(next);
  };
  const answer = (patch: Partial<Answers>) => update({ answers: { ...answers, ...patch }, submitted: false });

  const findings = submitted ? score(answers) : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className="glass-panel" style={panel}>
        <h2 style={{ ...heading, fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Puzzle size={20} color="var(--accent-cyan)" /> Challenge: find the manipulated file
        </h2>
        <p role="note" style={{ ...muted, color: '#fbbf24', marginBottom: '12px' }}>
          Practice only: the answers can be read in this page's code, so do not use this for graded exams. All data is synthetic.
        </p>
        <p style={{ ...muted, marginBottom: '12px' }}>
          You received five files, two manifests that disagree, one signature and one public key. Download them all into an empty
          folder, then examine them in the Batch Manifest Inspector, File Type Inspector and HMAC &amp; Signatures tabs. If your browser
          renames a repeated download to "name (1)", delete the old copies first.
        </p>
        <p style={{ ...muted, marginBottom: '12px' }}>
          public.pem comes from the same place as everything else. Compare its fingerprint with the one your lecturer gives you (lab
          sheet P6) before you trust the signature. The sample files are only the first bytes of each format, so some will not open.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {DOWNLOADS.map((item) => (
            <button key={item.name} className="btn btn-secondary" onClick={() => download(item.name, item.data(), 'application/octet-stream')}>
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <form
        className="glass-panel"
        style={panel}
        onSubmit={(e) => {
          e.preventDefault();
          if (isComplete(answers)) update({ answers, submitted: true });
        }}
      >
        <h3 style={heading}>Your findings</h3>
        <label style={muted}>
          Which manifest does the signature support?
          <select style={field} value={answers.signed ?? ''} onChange={(e) => answer({ signed: e.target.value as ManifestChoice })}>
            <option value="" disabled>
              Choose...
            </option>
            {MANIFESTS.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
            <option value="neither">Neither</option>
          </select>
        </label>

        {EVIDENCE_FILES.map(({ name }) => (
          <fieldset key={name} style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px', marginBottom: '12px' }}>
            <legend style={{ color: 'white', padding: '0 6px' }}>{name}</legend>
            <label style={muted}>
              Compared with the signed manifest
              <select
                style={field}
                value={answers.status[name] ?? ''}
                onChange={(e) => answer({ status: { ...answers.status, [name]: e.target.value as Status } })}
              >
                <option value="" disabled>
                  Choose...
                </option>
                <option value="matches">Matches</option>
                <option value="differs">Differs</option>
                <option value="unknown">Cannot tell</option>
              </select>
            </label>
            <label style={muted}>
              First bytes and extension
              <select
                style={{ ...field, marginBottom: 0 }}
                value={answers.type[name] ?? ''}
                onChange={(e) => answer({ type: { ...answers.type, [name]: e.target.value as TypeFit } })}
              >
                <option value="" disabled>
                  Choose...
                </option>
                <option value="fits">Fit each other</option>
                <option value="contradicts">Contradict each other</option>
                <option value="unknown">Cannot tell</option>
              </select>
            </label>
          </fieldset>
        ))}

        <p style={{ ...muted, color: 'white', marginBottom: '8px' }}>Tick only the conclusions the evidence justifies.</p>
        {CONCLUSIONS.map((c, i) => (
          <label key={c.text} style={{ ...muted, display: 'flex', gap: '8px', marginBottom: '6px' }}>
            <input
              type="checkbox"
              checked={answers.ticked.includes(i)}
              onChange={(e) => answer({ ticked: e.target.checked ? [...answers.ticked, i] : answers.ticked.filter((n) => n !== i) })}
            />
            {c.text}
          </label>
        ))}

        <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="btn btn-primary" type="submit" disabled={!isComplete(answers)}>
            Submit findings
          </button>
          <button className="btn btn-secondary" type="button" onClick={() => update({ answers: EMPTY, submitted: false })}>
            Start again
          </button>
          {!isComplete(answers) && <span style={muted}>Answer every list first.</span>}
        </div>
      </form>

      <div role="status" style={{ color: 'white' }}>
        {submitted && `${findings.filter((f) => f.correct).length} of ${findings.length} findings are supported by the evidence.`}
      </div>
      {submitted && (
        <div className="glass-panel" style={panel} data-testid="feedback">
          <h3 style={heading}>Feedback</h3>
          {findings.map((f) => (
            <div key={f.label} style={{ borderTop: '1px solid var(--border-color)', padding: '10px 0' }}>
              <span className={`badge ${f.correct ? 'badge-success' : 'badge-danger'}`}>{f.correct ? 'SUPPORTED' : 'CHECK AGAIN'}</span>{' '}
              <span style={{ color: 'white', fontSize: '0.9rem' }}>{f.label}</span>
              <p style={{ ...muted, marginTop: '4px' }}>{f.why}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
