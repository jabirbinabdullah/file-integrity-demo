# 🛡️ File Integrity Check Studio (MD5 & SHA Checksum Demo)

An interactive, high-performance web application and CLI toolkit designed to demonstrate cryptographic file hashing, checksum verification, tamper detection, and the **Avalanche Effect**.

![License](https://img.shields.io/badge/License-MIT-blue.svg)
![React](https://img.shields.io/badge/React-19.0-61dafb.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-blue.svg)
![Vite](https://img.shields.io/badge/Vite-8-646cff.svg)
![Web Crypto API](https://img.shields.io/badge/Security-Client--Side%20Web%20Crypto-emerald.svg)

---

## 📖 Overview

When downloading software releases, operating system ISOs, or sensitive financial documents, ensuring that a file has not been altered, corrupted during download, or tampered with by malware is essential. A matching hash shows that the contents equal those the reference hash was made from; it shows authenticity only when the reference comes from a trusted source.

**File Integrity Studio** provides:
- **Instant Browser Hashing**: Calculate MD5, SHA-1, SHA-256, and SHA-512 digests locally in your browser. Files are hashed in chunks by `hash-wasm` in a Web Worker; typed text uses the Web Crypto API and SparkMD5.
- **Expected Hash Verification**: Compare uploaded file hashes against publisher checksums with auto-normalizing match indicators (`MATCH ✅` vs `MISMATCH ❌`).
- **Identicon Fingerprints**: Render unique 5x5 visual color patterns from hash output bytes as a visual aid; it is not a substitute for comparing the full hash.
- **Tamper Simulation & Avalanche Effect**: Interactive real-time editor demonstrating how modifying even 1 letter flips ~50% of hash output bits.
- **Batch Manifest Inspector**: Verify loaded files, matched by name, against `SHA256SUMS` or `checksums.txt` files. Lab sheet for hashing, tamper simulation and manifests: [P1](docs/praktikum/P1-verifikasi-integritas.md).
- **File Type Inspector**: Compare a file's extension with the signature in its first 4 KB and view it as hex and ASCII. A signature is a clue, not proof. Lab sheet: [P2](docs/praktikum/P2-file-menyamar.md).
- **Collision Demo**: In the MD5 vs SHA Matrix tab, replay published MD5 and SHA-1 collisions or compare two of your own files. Lab sheet: [P3](docs/praktikum/P3-collision.md).
- **HMAC & Signatures**: Create and verify HMAC-SHA-256 tags and RSA-PSS signatures with demo keys, compare key fingerprints, and check the results with `openssl`. Files up to 200 MB. Lab sheet: [P4](docs/praktikum/P4-integritas-dan-keaslian.md).
- **Chain of Custody (simulation)**: Record acquisition, handover and re-verification of one item of evidence, download the report as JSON, import it again, and sign it or check its signature. A learning exercise, not legal evidence. Lab sheet: [P5](docs/praktikum/P5-penanganan-barang-bukti.md).
- **Challenge**: Practice finding the manipulated file using manifests, file signatures and a digital signature, with feedback. Answers are readable in the code, so it is not for graded exams. Lab sheet: [P6](docs/praktikum/P6-temukan-manipulasi.md).
- **CLI Toolkit**: Standalone Python and Bash scripts included for command-line usage.

---

## ⚡ Quick Start

### 1. Web Application

#### Prerequisites
- Node.js 20.19+ or 22.12+, and npm

#### Installation & Execution
```bash
# Clone or navigate to project directory
cd file-integrity-demo

# Install dependencies
npm install

# Launch Development Server
npm run dev

# Build Production Assets
npm run build
```

The web application will be accessible locally at `http://localhost:5173/`.

---

### 2. Command Line Interface (CLI) Tools

In addition to the Web UI, standalone CLI scripts are provided in the [`scripts/`](./scripts) folder:

#### Python Integrity CLI (`scripts/verify_integrity.py`)
```bash
# Run default demonstration with authentic vs tampered file test
python3 scripts/verify_integrity.py

# Calculate hash of a specific file
python3 scripts/verify_integrity.py hash my_file.iso -a sha256

# Verify single file against expected hash string
python3 scripts/verify_integrity.py hash my_file.iso -a sha256 -e 4a1aaf6df663...

# Generate checksum manifest for a directory
python3 scripts/verify_integrity.py generate ./my_folder -o checksums.txt -a sha256

# Verify local files against a manifest file
python3 scripts/verify_integrity.py check checksums.txt -a sha256
```

#### Bash Shell Script (`scripts/verify_integrity.sh`)
```bash
# Make executable and run native Linux sha256sum / md5sum test
chmod +x scripts/verify_integrity.sh
./scripts/verify_integrity.sh
```

---

## 🛠️ Key Modules & Architecture

```
/file-integrity-demo
├── index.html                   # Entry point with SEO meta tags & favicon
├── package.json                 # Project dependencies & scripts
├── scripts/
│   ├── verify_integrity.py      # Python CLI verification script
│   └── verify_integrity.sh      # Bash shell script verification demo
├── src/
│   ├── App.tsx                  # Main layout, tab navigation, header
│   ├── index.css                # Dark mode design system & utilities
│   ├── main.tsx                 # React DOM mount point
│   ├── components/              # One file per tab, plus shared parts
│   │   ├── HasherIntro.tsx, HashFlowAnimation.tsx     # Beginner guide
│   │   ├── FileHasher.tsx, IdenticonView.tsx          # File hasher and expected hash check
│   │   ├── TamperSandbox.tsx                          # Avalanche effect
│   │   ├── BatchVerifier.tsx                          # Manifest verification
│   │   ├── AlgorithmComparison.tsx, CollisionDemo.tsx # Comparison matrix and collisions
│   │   ├── TerminalGuide.tsx                          # CLI snippets
│   │   ├── EncryptionSandbox.tsx                      # AES-256-GCM demo
│   │   ├── FileInspector.tsx                          # File type and hex view
│   │   ├── SignatureDemo.tsx, SignaturePanel.tsx, AttackTable.tsx  # HMAC and signatures
│   │   ├── CustodyLog.tsx                             # Chain of custody
│   │   └── Challenge.tsx                              # Find the manipulated file
│   └── utils/                   # Logic without UI, with tests next to each module
```

---

## 🔒 Privacy & Security Model

- **100% Client-Side Hashing**: Files dropped into the application are read only inside your browser. **No file data is uploaded to any server or external API.**
- **Chunked Hashing**: Files are read in 2 MB chunks inside a Web Worker (`hash-wasm`), so a file is never loaded whole and the page stays responsive.
- **File Size Limit**: Up to **200 MB** per file. Larger files are not blocked, but are outside the supported and tested range.
- **Evidence Handling**: A file must not change while it is being hashed. For forensic work, access the original read-only (for example through a write blocker), hash it at acquisition, and confirm the working copy has the same hash before analysing it. Only Chromium has been tested.
- **Web Crypto API**: Used for typed-text hashing (SHA family), the AES-256-GCM encryption demo, and HMAC and RSA-PSS signatures.

---

## 📊 Hashing Algorithm Comparison Summary

| Algorithm | Output Bits | Hex Chars | Security Rating | Primary Recommended Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **MD5** | 128 bits | 32 chars | ⚠️ Broken | Fast checksum for accidental corruption, non-critical duplicate checks |
| **SHA-1** | 160 bits | 40 chars | ⚠️ Deprecated | Legacy Git commits, legacy certificates |
| **SHA-256** | 256 bits | 64 chars | ✅ Highly Secure | **Industry Standard** for software releases, Linux ISOs, SSL, Bitcoin |
| **SHA-512** | 512 bits | 128 chars | 🛡️ Ultra Secure | High-security financial audit logs, password hashing inner rounds |
| **CRC-32** | 32 bits | 8 chars | ❌ Non-Crypto | Hardware frame error detection (Ethernet, ZIP file headers) |

---

## 📜 License

Distributed under the [MIT License](LICENSE), Copyright (c) 2026 Adkhan Sholeh. Feel free to modify and reuse.
