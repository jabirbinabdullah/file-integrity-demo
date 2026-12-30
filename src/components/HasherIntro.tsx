import React, { useState } from 'react';
import { ShieldCheck, Fingerprint, Sparkles, ChevronDown, ChevronUp, Play, BookOpen, Layers, CheckCircle2, KeyRound } from 'lucide-react';
import { HashFlowAnimation } from './HashFlowAnimation';

interface HasherIntroProps {
  onStartDemo: (tab: 'hasher' | 'tamper' | 'batch' | 'encrypt') => void;
}

export const HasherIntro: React.FC<HasherIntroProps> = ({ onStartDemo }) => {
  const [expanded, setExpanded] = useState<boolean>(true);

  return (
    <div
      className="glass-panel"
      style={{
        padding: '24px',
        marginBottom: '28px',
        background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.9), rgba(17, 24, 39, 0.85))',
        border: '1px solid rgba(6, 182, 212, 0.25)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.3)',
      }}
    >
      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          cursor: 'pointer',
          userSelect: 'none',
        }}
        onClick={() => setExpanded(!expanded)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              padding: '10px',
              borderRadius: '12px',
              background: 'rgba(6, 182, 212, 0.15)',
              border: '1px solid rgba(6, 182, 212, 0.3)',
              color: 'var(--accent-cyan)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BookOpen size={24} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'white' }}>
                Welcome to File Integrity Studio
              </h2>
              <span className="badge badge-info" style={{ fontSize: '0.75rem' }}>
                Beginner Friendly Guide
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              What is a cryptographic hash, why does file integrity matter, and how do you use this app?
            </p>
          </div>
        </div>

        <button
          className="btn btn-secondary"
          style={{ padding: '6px 12px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          {expanded ? 'Collapse Guide' : 'Learn Hashing Basics'}
        </button>
      </div>

      {/* Expanded Educational Content */}
      {expanded && (
        <div style={{ marginTop: '24px', borderTop: '1px solid var(--border-color)', paddingTop: '20px' }}>
          {/* 3 Core Explanation Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
              gap: '20px',
              marginBottom: '24px',
            }}
          >
            {/* Concept 1: Digital Fingerprint */}
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.6)',
                padding: '20px',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <Fingerprint size={20} color="var(--accent-cyan)" />
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'white' }}>1. What is a File Hash?</h3>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.5' }}>
                A <strong>cryptographic hash</strong> (like MD5 or SHA-256) is a fixed-length string of characters generated mathematically from a file's contents. Think of it as a <strong>digital fingerprint</strong>: the same contents always give the same hash, and its length does not depend on the file size. Two different files can, in principle, share one (a collision).
              </p>
            </div>

            {/* Concept 2: Why Check Integrity */}
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.6)',
                padding: '20px',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <ShieldCheck size={20} color="var(--accent-emerald)" />
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'white' }}>2. Why Check Integrity?</h3>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.5' }}>
                When downloading software, OS images, or documents, files can get corrupted by bad Wi-Fi or intentionally tampered with by malware. Comparing the file's hash with the developer's published hash shows whether the contents are the same. It shows <strong>authenticity only if that published hash comes from a source you trust</strong>: an attacker who can replace both the file and the hash will still get a match.
              </p>
            </div>

            {/* Concept 3: MD5 vs SHA */}
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.6)',
                padding: '20px',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <Layers size={20} color="var(--accent-purple)" />
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'white' }}>3. MD5 vs. SHA-256</h3>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.5' }}>
                <strong>MD5</strong> (32 chars) is legacy and super fast, ideal for checking accidental file errors. <strong>SHA-256</strong> (64 chars) is the modern gold standard used worldwide for security, SSL certificates, and software distribution.
              </p>
            </div>

            {/* Concept 4: Hash vs Encryption */}
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.6)',
                padding: '20px',
                borderRadius: '12px',
                border: '1px solid rgba(168, 85, 247, 0.3)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <KeyRound size={20} color="var(--accent-purple)" />
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'white' }}>4. Hashing vs. Encryption</h3>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.5' }}>
                These are often confused, but they solve different problems. <strong>Hashing is one-way</strong>: you can
                never turn a hash back into the original file, and it needs no key — it only shows whether a file is
                the same as the one a reference hash was made from. <strong>Encryption is two-way</strong>: it needs a password/key, and anyone holding that key
                can decrypt the ciphertext back into the exact original data — it hides content rather than verifying
                it. Try the <strong>Encryption Demo</strong> tab to see both side by side.
              </p>
            </div>
          </div>

          {/* Simplest possible animation of the hashing process */}
          <HashFlowAnimation />

          {/* How To Use Steps Banner */}
          <div
            style={{
              background: 'rgba(6, 182, 212, 0.06)',
              border: '1px solid rgba(6, 182, 212, 0.25)',
              borderRadius: '12px',
              padding: '20px',
              marginBottom: '20px',
            }}
          >
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent-cyan)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={16} /> How to Use This Studio in 3 Easy Steps:
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <span style={{ background: 'var(--accent-cyan)', color: '#090d16', fontWeight: 800, width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', flexShrink: 0 }}>
                  1
                </span>
                <div>
                  <div style={{ fontWeight: 600, color: 'white', fontSize: '0.85rem' }}>Upload or Drop a File</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Drop any document, zip, image, or ISO file into the <strong>File Hasher</strong>. Your browser computes hashes locally in seconds.
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <span style={{ background: 'var(--accent-cyan)', color: '#090d16', fontWeight: 800, width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', flexShrink: 0 }}>
                  2
                </span>
                <div>
                  <div style={{ fontWeight: 600, color: 'white', fontSize: '0.85rem' }}>Paste Official Checksum</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Copy the expected hash from the website or developer download page and paste it in the verification field.
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <span style={{ background: 'var(--accent-cyan)', color: '#090d16', fontWeight: 800, width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', flexShrink: 0 }}>
                  3
                </span>
                <div>
                  <div style={{ fontWeight: 600, color: 'white', fontSize: '0.85rem' }}>Instant Result Confirmation</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    A green <strong>MATCH ✅</strong> banner means the file has the same contents as the reference. It is only as trustworthy as the place you got that hash, and the algorithm used (MD5 and SHA-1 are weak). Red means the contents differ.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Action Shortcuts */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              <CheckCircle2 size={16} color="var(--accent-emerald)" />
              <span>100% Privacy Protected: Files never leave your device (processed locally in your browser).</span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              <button
                className="btn btn-primary"
                onClick={() => onStartDemo('hasher')}
                style={{ fontSize: '0.825rem', padding: '8px 14px' }}
              >
                <Play size={14} /> Try File Checksum Demo
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => onStartDemo('tamper')}
                style={{ fontSize: '0.825rem', padding: '8px 14px' }}
              >
                ⚡ Test Tamper Simulator
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => onStartDemo('encrypt')}
                style={{ fontSize: '0.825rem', padding: '8px 14px' }}
              >
                <KeyRound size={14} /> Try Encryption Demo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
