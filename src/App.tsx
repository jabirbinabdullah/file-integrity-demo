import { useEffect, useState } from 'react';
import { Shield, FileCheck, Zap, Award, Terminal, Lock, KeyRound, FileSearch, PenTool, ClipboardList, Puzzle } from 'lucide-react';
import { HasherIntro } from './components/HasherIntro';
import { FileHasher } from './components/FileHasher';
import { FileInspector } from './components/FileInspector';
import { SignatureDemo } from './components/SignatureDemo';
import { TamperSandbox } from './components/TamperSandbox';
import { BatchVerifier } from './components/BatchVerifier';
import { AlgorithmComparison } from './components/AlgorithmComparison';
import { TerminalGuide } from './components/TerminalGuide';
import { EncryptionSandbox } from './components/EncryptionSandbox';
import { CustodyLog } from './components/CustodyLog';
import { Challenge } from './components/Challenge';

export default function App() {
  const [activeTab, setActiveTab] = useState<'hasher' | 'tamper' | 'batch' | 'compare' | 'terminal' | 'encrypt' | 'inspect' | 'sign' | 'custody' | 'challenge'>('hasher');

  // A file dropped beside a dropzone would otherwise be opened by the browser, running any script in it.
  useEffect(() => {
    const block = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, []);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Header */}
      <header
        style={{
          borderBottom: '1px solid var(--border-color)',
          background: 'rgba(11, 15, 25, 0.85)',
          backdropFilter: 'blur(16px)',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          padding: '16px 24px',
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-blue))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 20px rgba(6, 182, 212, 0.4)',
              }}
            >
              <Shield size={24} color="white" />
            </div>
            <div>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'white', letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: '8px' }}>
                File Integrity Studio <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>MD5 & SHA Checksum Demo</span>
              </h1>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Real-time cryptographic hash verification, tamper detection, and avalanche effect simulation
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: 'var(--accent-emerald)', background: 'rgba(16, 185, 129, 0.1)', padding: '6px 14px', borderRadius: '9999px', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
            <Lock size={14} /> Client-Side Processing (0 Bytes Uploaded)
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ flex: 1, maxWidth: '1200px', width: '100%', margin: '0 auto', padding: '32px 24px' }}>
        {/* Beginner Introduction & Hashing 101 Banner */}
        <HasherIntro onStartDemo={(tab) => setActiveTab(tab)} />

        {/* Navigation Tabs */}
        <nav style={{ display: 'flex', gap: '8px', marginBottom: '28px', flexWrap: 'wrap', background: 'rgba(17, 24, 39, 0.5)', padding: '6px', borderRadius: '14px', border: '1px solid var(--border-color)' }}>
          <button
            className={`tab-btn ${activeTab === 'hasher' ? 'active' : ''}`}
            onClick={() => setActiveTab('hasher')}
          >
            <Shield size={18} /> File Hasher & Verifier
          </button>
          <button
            className={`tab-btn ${activeTab === 'tamper' ? 'active' : ''}`}
            onClick={() => setActiveTab('tamper')}
          >
            <Zap size={18} /> Tamper Simulator & Avalanche
          </button>
          <button
            className={`tab-btn ${activeTab === 'batch' ? 'active' : ''}`}
            onClick={() => setActiveTab('batch')}
          >
            <FileCheck size={18} /> Batch Manifest Inspector
          </button>
          <button
            className={`tab-btn ${activeTab === 'compare' ? 'active' : ''}`}
            onClick={() => setActiveTab('compare')}
          >
            <Award size={18} /> MD5 vs SHA Matrix
          </button>
          <button
            className={`tab-btn ${activeTab === 'terminal' ? 'active' : ''}`}
            onClick={() => setActiveTab('terminal')}
          >
            <Terminal size={18} /> CLI & Code Guide
          </button>
          <button
            className={`tab-btn ${activeTab === 'encrypt' ? 'active' : ''}`}
            onClick={() => setActiveTab('encrypt')}
          >
            <KeyRound size={18} /> Encryption Demo
          </button>
          <button
            className={`tab-btn ${activeTab === 'inspect' ? 'active' : ''}`}
            onClick={() => setActiveTab('inspect')}
          >
            <FileSearch size={18} /> File Type Inspector
          </button>
          <button
            className={`tab-btn ${activeTab === 'sign' ? 'active' : ''}`}
            onClick={() => setActiveTab('sign')}
          >
            <PenTool size={18} /> HMAC & Signatures
          </button>
          <button
            className={`tab-btn ${activeTab === 'custody' ? 'active' : ''}`}
            onClick={() => setActiveTab('custody')}
          >
            <ClipboardList size={18} /> Chain of Custody
          </button>
          <button
            className={`tab-btn ${activeTab === 'challenge' ? 'active' : ''}`}
            onClick={() => setActiveTab('challenge')}
          >
            <Puzzle size={18} /> Challenge
          </button>
        </nav>

        {/* Tab Views */}
        {activeTab === 'hasher' && <FileHasher />}
        {activeTab === 'tamper' && <TamperSandbox />}
        {activeTab === 'batch' && <BatchVerifier />}
        {activeTab === 'compare' && <AlgorithmComparison />}
        {activeTab === 'terminal' && <TerminalGuide />}
        {activeTab === 'encrypt' && <EncryptionSandbox />}
        {activeTab === 'inspect' && <FileInspector />}
        {activeTab === 'sign' && <SignatureDemo />}
        {activeTab === 'custody' && <CustodyLog />}
        {activeTab === 'challenge' && <Challenge />}
      </main>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid var(--border-color)', padding: '24px', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)', background: 'rgba(9, 13, 22, 0.9)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <strong>File Integrity Verification Demo</strong> &bull; Demonstrating MD5, SHA-1, SHA-256, & SHA-512 Hashing
          </div>
          <div style={{ display: 'flex', gap: '16px' }}>
            <span style={{ color: 'var(--accent-cyan)' }}>FIPS 180-4 Standard</span>
            <span style={{ color: 'var(--accent-purple)' }}>Avalanche Effect ~50%</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
