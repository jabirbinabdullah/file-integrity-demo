import React, { useEffect, useRef, useState } from 'react';
import { Cog, Clapperboard } from 'lucide-react';
import { computeStringHashes } from '../utils/hashUtils';

/**
 * The simplest possible visual of "what is hashing": an input of any size
 * flows into a hash function box and always comes out the other side as a
 * fixed-length digest — looping through inputs of very different lengths to
 * make the "fixed output, no matter the input" point without words.
 */

const SAMPLE_INPUTS = [
  'Hi',
  'Hello, World!',
  'The quick brown fox jumps over the lazy dog — a much longer sentence, just to prove the point.',
];

const OUTPUT_LENGTH = 16; // shortened digest, purely for the animation
const HEX_CHARS = '0123456789abcdef';
const SCRAMBLE_MS = 1100;
const HOLD_MS = 2200;

function randomHex(length: number): string {
  let s = '';
  for (let i = 0; i < length; i++) {
    s += HEX_CHARS[Math.floor(Math.random() * HEX_CHARS.length)];
  }
  return s;
}

export const HashFlowAnimation: React.FC = () => {
  const [inputIndex, setInputIndex] = useState(0);
  const [output, setOutput] = useState<string>(() => randomHex(OUTPUT_LENGTH));
  const [isProcessing, setIsProcessing] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    let cycleTimeout: ReturnType<typeof setTimeout>;
    let scrambleInterval: ReturnType<typeof setInterval>;

    const runCycle = async (idx: number) => {
      if (!mountedRef.current) return;
      setInputIndex(idx);
      setIsProcessing(true);

      scrambleInterval = setInterval(() => {
        if (!mountedRef.current) return;
        setOutput(randomHex(OUTPUT_LENGTH));
      }, 80);

      const text = SAMPLE_INPUTS[idx];
      const [hashes] = await Promise.all([
        computeStringHashes(text),
        new Promise((resolve) => setTimeout(resolve, SCRAMBLE_MS)),
      ]);

      clearInterval(scrambleInterval);
      if (!mountedRef.current) return;

      setOutput(hashes.sha256.slice(0, OUTPUT_LENGTH));
      setIsProcessing(false);

      cycleTimeout = setTimeout(() => {
        void runCycle((idx + 1) % SAMPLE_INPUTS.length);
      }, HOLD_MS);
    };

    void runCycle(0);

    return () => {
      mountedRef.current = false;
      clearTimeout(cycleTimeout);
      clearInterval(scrambleInterval);
    };
  }, []);

  const currentInput = SAMPLE_INPUTS[inputIndex];

  return (
    <div
      className="glass-panel"
      style={{
        padding: '20px',
        marginBottom: '24px',
        border: '1px solid rgba(6, 182, 212, 0.25)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
        <Clapperboard size={16} color="var(--accent-cyan)" />
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Watch it happen: any input, however long, always comes out the same fixed length on the other side.
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        {/* Input box */}
        <div
          style={{
            flex: '1 1 200px',
            minWidth: '180px',
            background: '#090d16',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '10px',
            padding: '14px',
          }}
        >
          <div
            style={{
              fontSize: '0.7rem',
              color: 'var(--text-dim)',
              marginBottom: '6px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            Input (any length)
          </div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.8rem',
              color: 'white',
              minHeight: '36px',
              wordBreak: 'break-word',
            }}
          >
            {currentInput}
          </div>
        </div>

        <FlowDots active={isProcessing} />

        {/* Hash function box */}
        <div
          style={{
            flex: '0 0 auto',
            width: '92px',
            height: '92px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, rgba(6,182,212,0.18), rgba(139,92,246,0.18))',
            border: '1px solid rgba(6, 182, 212, 0.4)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            boxShadow: isProcessing ? '0 0 24px rgba(6, 182, 212, 0.35)' : 'none',
            transition: 'box-shadow 0.3s ease',
          }}
        >
          <Cog
            size={26}
            color="var(--accent-cyan)"
            style={{ animation: isProcessing ? 'hash-spin 0.9s linear infinite' : 'none' }}
          />
          <span style={{ fontSize: '0.65rem', color: 'var(--accent-cyan)', fontWeight: 700 }}>SHA-256</span>
        </div>

        <FlowDots active={isProcessing} />

        {/* Output box */}
        <div
          style={{
            flex: '1 1 200px',
            minWidth: '180px',
            background: '#090d16',
            border: isProcessing ? '1px solid rgba(6, 182, 212, 0.4)' : '1px solid rgba(16, 185, 129, 0.4)',
            borderRadius: '10px',
            padding: '14px',
            transition: 'border-color 0.3s ease',
          }}
        >
          <div
            style={{
              fontSize: '0.7rem',
              color: 'var(--text-dim)',
              marginBottom: '6px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            Output (always fixed length)
          </div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.8rem',
              color: isProcessing ? 'var(--accent-cyan)' : '#34d399',
              wordBreak: 'break-all',
            }}
          >
            {output}&hellip;
          </div>
        </div>
      </div>
    </div>
  );
};

const FlowDots: React.FC<{ active: boolean }> = ({ active }) => (
  <div style={{ position: 'relative', width: '32px', height: '8px', flex: '0 0 auto' }}>
    {[0, 1, 2].map((i) => (
      <span
        key={i}
        style={{
          position: 'absolute',
          top: '1px',
          left: 0,
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          background: 'var(--accent-cyan)',
          opacity: active ? 0.9 : 0.25,
          animation: active ? `hash-flow-dot 1s ${i * 0.25}s linear infinite` : 'none',
        }}
      />
    ))}
  </div>
);
