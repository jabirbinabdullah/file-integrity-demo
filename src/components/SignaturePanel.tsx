import React, { useEffect, useRef, useState } from 'react';
import { exportPublicKey, fingerprint, generateSigningKeys, importPublicKey, signFile, verifyFile } from '../utils/signing';
import { download } from '../utils/download';
import { visibleName } from '../utils/fileSignature';
import { field, muted } from './cryptoStyles';

/** A .sig file is a few hundred bytes; anything large was picked by mistake. */
const MAX_SIG_FILE = 16 * 1024;

// Kept outside the component so switching tabs does not lose the keys. A reload does.
let sessionKeys: { pair: CryptoKeyPair; pem: string } | null = null;
// Raised by every generate, forget and panel removal, so a key pair still being made cannot appear unseen.
let keyRequest = 0;

const KEEP_PUBLIC = 'Signatures made with it can only be checked with its public key, so download that first if you still need it.';

type Kind = 'valid' | 'invalid' | 'unchecked' | 'failed' | 'done';
const BADGE = { valid: 'badge-success', invalid: 'badge-danger', unchecked: 'badge-warning', failed: 'badge-warning', done: 'badge-info' } as const;
const LABEL = { valid: 'VALID', invalid: 'INVALID', unchecked: 'NOT CHECKED', failed: 'FAILED', done: 'DONE' } as const;

interface Outcome {
  kind: Kind;
  text: string;
  /** Fingerprint of the key a VALID result was checked with. */
  print?: string;
  /** The file it is about; the message is hidden once another file is chosen. */
  file: File | null;
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));
const spaced = (hex: string) => hex.replace(/(.{4})(?=.)/g, '$1 ');

interface Props {
  file: File | null;
  tooLarge: boolean;
  /** Where the file to sign comes from, as named in the description. */
  source?: string;
}

export const SignaturePanel: React.FC<Props> = ({ file, tooLarge, source = 'the file chosen above' }) => {
  const [keys, setKeys] = useState(sessionKeys);
  const [pem, setPem] = useState<string>(sessionKeys?.pem ?? '');
  const [signature, setSignature] = useState<{ bytes: Uint8Array<ArrayBuffer>; signedFile: File | null } | null>(null); // signedFile: null when loaded
  const [expected, setExpected] = useState<string>('');
  const [keyInfo, setKeyInfo] = useState<{ pem: string; print?: string; error?: string } | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const sigInput = useRef<HTMLInputElement>(null);
  const latestRun = useRef(0);

  // A key pair finished after leaving the tab would be stored but not shown by the next panel.
  useEffect(
    () => () => {
      keyRequest++;
    },
    []
  );

  // Fingerprint of whatever public key is in the box.
  useEffect(() => {
    if (!pem.trim()) return;
    let current = true;
    importPublicKey(pem)
      .then(fingerprint)
      .then(
        (print) => current && setKeyInfo({ pem, print }),
        (err) => current && setKeyInfo({ pem, error: message(err) })
      );
    return () => {
      current = false;
    };
  }, [pem]);

  const changed = () => {
    latestRun.current++;
    setOutcome(null);
  };

  // busy stays on until this panel's work finishes.
  const run = async (failure: Kind, operation: () => Promise<Omit<Outcome, 'file'>>) => {
    changed();
    const current = latestRun.current;
    setBusy(true);
    let result: Omit<Outcome, 'file'>;
    try {
      result = await operation();
    } catch (err) {
      result = { kind: failure, text: message(err) };
    }
    setBusy(false);
    if (current === latestRun.current) setOutcome({ ...result, file });
  };

  const generate = () => {
    if (sessionKeys && !window.confirm(`Replace your key pair? ${KEEP_PUBLIC}`)) return;
    const request = ++keyRequest;
    return run('failed', async () => {
      const pair = await generateSigningKeys();
      const pem = await exportPublicKey(pair.publicKey);
      if (request !== keyRequest) return { kind: 'done', text: 'Key pair discarded: the keys were changed in the meantime.' };
      sessionKeys = { pair, pem };
      setKeys(sessionKeys);
      setPem(sessionKeys.pem);
      setSignature(null);
      return { kind: 'done', text: 'New key pair. The private key cannot be exported and is lost when the page is reloaded.' };
    });
  };

  const forget = () => {
    if (!window.confirm(`Remove your key pair from this page? ${KEEP_PUBLIC}`)) return;
    keyRequest++;
    changed();
    // Someone else's pasted public key and a loaded signature are not yours to remove.
    if (pem === keys?.pem) setPem('');
    if (signature?.signedFile) setSignature(null);
    sessionKeys = null;
    setKeys(null);
  };

  const sign = () =>
    run('failed', async () => {
      const current = latestRun.current;
      const bytes = await signFile(file!, keys!.pair.privateKey);
      if (current === latestRun.current) setSignature({ bytes, signedFile: file });
      return { kind: 'done', text: 'File signed. Download the signature and your public key to share them.' };
    });

  const verify = () =>
    run('unchecked', async () => {
      const publicKey = await importPublicKey(pem);
      const print = await fingerprint(publicKey);
      return (await verifyFile(file!, publicKey, signature!.bytes))
        ? {
            kind: 'valid',
            print,
            text: `The signature fits this file and the public key ${print.slice(0, 16)}…, so it was made with the matching private key. This does not show who used that key, or when.`,
          }
        : {
            kind: 'invalid',
            text: 'The signature does not fit. The file, the public key or the signature differs, or it was made with other settings (this app checks only RSA-PSS, SHA-256, 32-byte salt).',
          };
    });

  const loadSignature = async (picked: File) => {
    changed();
    setSignature(null);
    if (picked.size > MAX_SIG_FILE) {
      setOutcome({ kind: 'unchecked', text: 'That is too large to be a signature file.', file });
      return;
    }
    const current = latestRun.current;
    try {
      const bytes = new Uint8Array(await picked.arrayBuffer());
      if (current === latestRun.current) setSignature({ bytes, signedFile: null });
    } catch (err) {
      if (current === latestRun.current) setOutcome({ kind: 'unchecked', text: message(err), file });
    }
  };

  const info = pem.trim() && keyInfo?.pem === pem ? keyInfo : null;
  const wanted = expected.replace(/[\s:]+/g, '').toLowerCase();
  const wantedOk = /^[0-9a-f]{64}$/.test(wanted);
  const usable = file !== null && !tooLarge && !busy;

  // Worked out while rendering, so editing the expected fingerprint updates a VALID result too.
  const shown = () => {
    if (!outcome || outcome.file !== file) return null;
    let badge: string = BADGE[outcome.kind];
    let label: string = LABEL[outcome.kind];
    let text = outcome.text;
    if (outcome.kind === 'valid') {
      if (wantedOk && wanted !== outcome.print) {
        badge = 'badge-danger';
        label = 'VALID, BUT DIFFERENT KEY';
        text = 'The signature fits this file, but the key is not the one whose fingerprint you were given. Do not treat it as the signer you expected.';
      } else if (!wantedOk) {
        text += ' You have not checked whose key this is.';
      }
    }
    return (
      <>
        <span className={`badge ${badge}`}>{label}</span> {text}
      </>
    );
  };

  return (
    <div className="glass-panel" style={{ padding: '24px' }}>
      <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'white', marginBottom: '8px' }}>Digital signature (RSA-PSS)</h3>
      <p style={{ ...muted, marginBottom: '16px' }}>
        Only the private key can sign; anyone with the public key can verify. Uses {source}.
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
        <button className="btn btn-secondary" disabled={busy} onClick={generate}>
          Generate key pair
        </button>
        <button className="btn btn-primary" disabled={!usable || !keys} onClick={sign}>
          Sign file
        </button>
        <button
          className="btn btn-secondary"
          disabled={!keys}
          onClick={() => download('public.pem', keys!.pem, 'application/x-pem-file')}
        >
          Download my public key
        </button>
        <button
          className="btn btn-secondary"
          disabled={!signature?.signedFile || signature.signedFile !== file}
          onClick={() => download('signature.sig', signature!.bytes, 'application/octet-stream')}
        >
          Download signature
        </button>
        <button className="btn btn-secondary" disabled={busy || !keys} onClick={forget}>
          Forget keys
        </button>
      </div>

      <label style={muted}>
        Public key used to verify (PEM). Yours after generating; paste another to check someone else&apos;s signature.
        <textarea
          style={{ ...field, minHeight: '110px', resize: 'vertical' }}
          value={pem}
          spellCheck={false}
          readOnly={busy}
          onChange={(e) => {
            changed();
            setPem(e.target.value);
          }}
        />
      </label>
      {info?.error && <p style={{ ...muted, color: '#fbbf24', marginBottom: '12px' }}>{info.error}</p>}
      {info?.print && (
        <p style={{ ...muted, marginBottom: '12px', overflowWrap: 'anywhere' }}>
          Fingerprint of this key (SHA-256): <code style={{ color: 'white' }}>{spaced(info.print)}</code>
          {keys && pem === keys.pem ? ' (your own key)' : ''}
        </p>
      )}
      <label style={muted}>
        Fingerprint the signer gave you through a trusted channel (optional)
        <input style={field} value={expected} spellCheck={false} autoComplete="off" onChange={(e) => setExpected(e.target.value)} />
      </label>
      {wanted && !wantedOk && (
        <p style={{ ...muted, marginBottom: '12px' }}>
          <span className="badge badge-warning">NOT CHECKED</span> A SHA-256 fingerprint is 64 hex characters.
        </p>
      )}
      {wantedOk && info?.print && (
        <p style={{ ...muted, marginBottom: '12px' }}>
          <span className={`badge ${wanted === info.print ? 'badge-success' : 'badge-danger'}`}>
            {wanted === info.print ? 'SAME KEY' : 'DIFFERENT KEY'}
          </span>
        </p>
      )}

      <input
        type="file"
        ref={sigInput}
        style={{ display: 'none' }}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          if (picked) loadSignature(picked);
        }}
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        <button className="btn btn-secondary" disabled={busy} onClick={() => sigInput.current?.click()}>
          Load signature file
        </button>
        <button className="btn btn-primary" disabled={!usable || !signature || !pem.trim()} onClick={verify}>
          Verify signature
        </button>
        <span style={muted}>
          {!signature && 'No signature yet'}
          {signature && `Signature: ${signature.bytes.length} bytes, `}
          {signature && !signature.signedFile && 'loaded from a file'}
          {signature?.signedFile && (
            <>
              made here for{' '}
              <bdo dir="ltr" style={{ direction: 'ltr', unicodeBidi: 'bidi-override', overflowWrap: 'anywhere' }}>
                {visibleName(signature.signedFile.name)}
              </bdo>
            </>
          )}
        </span>
      </div>

      {busy && <p style={{ ...muted, marginTop: '12px' }}>Working...</p>}
      <div role="status" style={{ marginTop: '12px', color: 'white', fontSize: '0.9rem', overflowWrap: 'anywhere' }}>
        {shown()}
      </div>
      <p style={{ ...muted, marginTop: '16px', overflowWrap: 'anywhere' }}>
        Check outside the app:{' '}
        <code>
          openssl dgst -sha256 -sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:32 -verify public.pem -signature signature.sig FILE
        </code>
        <br />
        Fingerprint: <code>openssl pkey -pubin -in public.pem -outform DER | openssl dgst -sha256</code>
      </p>
    </div>
  );
};
