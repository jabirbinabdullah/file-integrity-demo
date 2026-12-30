import React, { useState, useEffect } from 'react';
import { Zap, RotateCcw, Cpu } from 'lucide-react';
import { computeStringHashes, type HashResult, calculateBitDifference } from '../utils/hashUtils';
import { IdenticonView } from './IdenticonView';

const INITIAL_TEXT = `CONFIDENTIAL WIRE TRANSFER
Account Number: 9876-5432-1000
Amount: $1,000,000 USD
Authorized By: Chief Executive Officer
Timestamp: 2026-09-24T09:40:00Z`;

export const TamperSandbox: React.FC = () => {
  const [originalText] = useState<string>(INITIAL_TEXT);
  const [liveText, setLiveText] = useState<string>(INITIAL_TEXT);
  
  const [origHashes, setOrigHashes] = useState<HashResult | null>(null);
  const [liveHashes, setLiveHashes] = useState<HashResult | null>(null);
  const [algo, setAlgo] = useState<'sha256' | 'md5' | 'sha512'>('sha256');

  useEffect(() => {
    computeStringHashes(originalText).then(setOrigHashes);
  }, [originalText]);

  useEffect(() => {
    computeStringHashes(liveText).then(setLiveHashes);
  }, [liveText]);

  const applyTamperAction = (action: string) => {
    switch (action) {
      case 'amount':
        setLiveText(originalText.replace('$1,000,000', '$9,000,000'));
        break;
      case 'space':
        setLiveText(originalText + ' ');
        break;
      case 'case':
        setLiveText(originalText.replace('Officer', 'officer'));
        break;
      case 'zero-width':
        setLiveText(originalText.replace('Amount:', 'Amount:\u200B'));
        break;
      case 'reset':
        setLiveText(originalText);
        break;
      default:
        break;
    }
  };

  const getHash = (h: HashResult | null, type: string) => {
    if (!h) return '';
    if (type === 'sha256') return h.sha256;
    if (type === 'md5') return h.md5;
    if (type === 'sha512') return h.sha512;
    return h.sha256;
  };

  const origHashStr = getHash(origHashes, algo);
  const liveHashStr = getHash(liveHashes, algo);
  const isMatch = origHashStr === liveHashStr;

  const bitMetrics = calculateBitDifference(origHashStr, liveHashStr);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Intro Panel */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Zap size={22} color="var(--accent-amber)" /> Tamper Simulation & Avalanche Effect
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {(['sha256', 'md5', 'sha512'] as const).map((a) => (
              <button
                key={a}
                className={`btn ${algo === a ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setAlgo(a)}
                style={{ padding: '6px 12px', fontSize: '0.8rem', textTransform: 'uppercase' }}
              >
                {a}
              </button>
            ))}
          </div>
        </div>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Cryptographic hash functions feature the <strong>Avalanche Effect</strong>: changing even a single character or byte causes roughly 50% of the hash output bits to invert unpredictably.
        </p>

        {/* Quick Tamper Preset Buttons */}
        <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={() => applyTamperAction('amount')}>
            ✏️ Change $1M to $9M
          </button>
          <button className="btn btn-secondary" onClick={() => applyTamperAction('space')}>
            🔍 Add Trailing Space
          </button>
          <button className="btn btn-secondary" onClick={() => applyTamperAction('case')}>
            🔤 Capitalization Flip ('Officer' → 'officer')
          </button>
          <button className="btn btn-secondary" onClick={() => applyTamperAction('zero-width')}>
            👻 Insert Invisible Character
          </button>
          <button className="btn btn-accent" onClick={() => applyTamperAction('reset')}>
            <RotateCcw size={14} /> Reset Original Text
          </button>
        </div>
      </div>

      {/* Live Side-by-Side Editor & Hashes */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '20px' }}>
        {/* Original Reference Box */}
        <div className="glass-panel" style={{ padding: '20px', border: '1px solid rgba(59, 130, 246, 0.3)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontWeight: 600, color: 'var(--accent-blue)', fontSize: '0.9rem' }}>
              📄 Original Authentic Document
            </span>
            <span className="badge badge-info">Baseline</span>
          </div>
          <pre
            style={{
              background: '#090d16',
              padding: '12px',
              borderRadius: '8px',
              fontSize: '0.825rem',
              color: 'var(--text-main)',
              height: '140px',
              overflowY: 'auto',
              border: '1px solid rgba(255,255,255,0.05)',
            }}
          >
            {originalText}
          </pre>

          {/* Original Hash */}
          <div style={{ marginTop: '16px' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
              Baseline {algo.toUpperCase()} Hash:
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <IdenticonView hash={origHashStr} size={36} />
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.75rem',
                  color: 'var(--accent-cyan)',
                  wordBreak: 'break-all',
                }}
              >
                {origHashStr}
              </div>
            </div>
          </div>
        </div>

        {/* Live Editable / Tampered Box */}
        <div
          className="glass-panel"
          style={{
            padding: '20px',
            border: isMatch ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(244, 63, 94, 0.5)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontWeight: 600, color: isMatch ? '#34d399' : '#fb7185', fontSize: '0.9rem' }}>
              {isMatch ? '✅ Unmodified Document' : '⚠️ Tampered / Modified Document'}
            </span>
            <span className={isMatch ? 'badge badge-success' : 'badge badge-danger'}>
              {isMatch ? 'INTEGRITY OK' : 'TAMPER DETECTED'}
            </span>
          </div>

          <textarea
            value={liveText}
            onChange={(e) => setLiveText(e.target.value)}
            style={{
              width: '100%',
              height: '140px',
              background: '#090d16',
              padding: '12px',
              borderRadius: '8px',
              color: isMatch ? 'white' : '#fb7185',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.825rem',
              border: '1px solid rgba(255,255,255,0.1)',
              resize: 'none',
              outline: 'none',
            }}
          />

          {/* Live Hash Output */}
          <div style={{ marginTop: '16px' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
              Live Calculated {algo.toUpperCase()} Hash:
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <IdenticonView hash={liveHashStr} size={36} />
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.75rem',
                  color: isMatch ? 'var(--accent-cyan)' : '#fb7185',
                  wordBreak: 'break-all',
                }}
              >
                {liveHashStr}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Avalanche Meter Panel */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'white', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Cpu size={18} color="var(--accent-purple)" /> Avalanche Analysis & Bit Flip Statistics
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '16px' }}>
          <div style={{ background: 'rgba(15,23,42,0.5)', padding: '16px', borderRadius: '12px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Integrity State</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: isMatch ? '#34d399' : '#fb7185' }}>
              {isMatch ? 'Pristine (0% Diff)' : 'Compromised'}
            </div>
          </div>

          <div style={{ background: 'rgba(15,23,42,0.5)', padding: '16px', borderRadius: '12px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Bits Flipped</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>
              {bitMetrics.bitDiff} / {bitMetrics.totalBits} bits
            </div>
          </div>

          <div style={{ background: 'rgba(15,23,42,0.5)', padding: '16px', borderRadius: '12px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Avalanche Ratio</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--accent-purple)' }}>
              {bitMetrics.percentage.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Progress Bar Visualizing Avalanche Ratio */}
        <div style={{ marginTop: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
            <span>Bit Inversion Gauge (Ideal Avalanche = ~50%)</span>
            <span>{bitMetrics.percentage.toFixed(1)}%</span>
          </div>
          <div style={{ height: '10px', background: '#111827', borderRadius: '5px', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${bitMetrics.percentage}%`,
                background: isMatch
                  ? 'var(--accent-emerald)'
                  : 'linear-gradient(90deg, var(--accent-purple), var(--accent-rose))',
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
