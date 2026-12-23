import SparkMD5 from 'spark-md5';
import type { WorkerReply } from './hash.worker';

export interface HashResult {
  md5: string;
  sha1: string;
  sha256: string;
  sha512: string;
}

export type HashAlgorithm = 'md5' | 'sha1' | 'sha256' | 'sha512';

/** MD5 and SHA-1 have practical collision attacks. */
export function isWeakAlgorithm(name: string): boolean {
  return name === 'MD5' || name === 'SHA-1';
}

/**
 * Computes hash of a string using specified algorithm or all algorithms
 */
export async function computeStringHashes(text: string): Promise<HashResult> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);

  // MD5 via SparkMD5
  const md5 = SparkMD5.ArrayBuffer.hash(data.buffer);

  // SHA family via Web Crypto API
  const sha1Buffer = await crypto.subtle.digest('SHA-1', data);
  const sha256Buffer = await crypto.subtle.digest('SHA-256', data);
  const sha512Buffer = await crypto.subtle.digest('SHA-512', data);

  return {
    md5,
    sha1: bufToHex(sha1Buffer),
    sha256: bufToHex(sha256Buffer),
    sha512: bufToHex(sha512Buffer),
  };
}

/**
 * Computes hashes for a File in a Web Worker, reading it chunk by chunk.
 * Aborting the signal stops the worker and rejects with an AbortError.
 */
export async function computeFileHashes(
  file: File,
  onProgress?: (percentage: number) => void,
  signal?: AbortSignal
): Promise<HashResult> {
  signal?.throwIfAborted();
  // Node (tests) has no Worker. Browsers always take the worker path below.
  if (typeof Worker === 'undefined') {
    const { hashFileInChunks } = await import('./fileHash');
    return hashFileInChunks(file, onProgress, signal);
  }

  const worker = new Worker(new URL('./hash.worker.ts', import.meta.url), { type: 'module' });
  let onAbort = () => {};
  try {
    return await new Promise<HashResult>((resolve, reject) => {
      onAbort = () => reject(signal?.reason);
      signal?.addEventListener('abort', onAbort, { once: true });
      worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
        if (data.type === 'progress') onProgress?.(data.percentage);
        else if (data.type === 'done') resolve(data.hashes);
        else reject(new Error(data.message));
      };
      worker.onerror = (event) => reject(new Error(event.message || 'The hashing worker failed'));
      worker.onmessageerror = () => reject(new Error('The hashing worker sent an unreadable message'));
      worker.postMessage(file);
    });
  } finally {
    signal?.removeEventListener('abort', onAbort);
    worker.terminate();
  }
}

/**
 * Converts ArrayBuffer to Hex String
 */
export function bufToHex(buffer: ArrayBuffer): string {
  const byteArray = new Uint8Array(buffer);
  return Array.from(byteArray)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Calculates bit differences (Hamming Distance) between two hex strings of equal length
 */
export function calculateBitDifference(hex1: string, hex2: string): {
  bitDiff: number;
  totalBits: number;
  percentage: number;
} {
  const len = Math.min(hex1.length, hex2.length);
  let totalBits = len * 4;
  let bitDiff = 0;

  for (let i = 0; i < len; i++) {
    const v1 = parseInt(hex1[i], 16);
    const v2 = parseInt(hex2[i], 16);
    if (isNaN(v1) || isNaN(v2)) continue;

    // XOR gives differing bits
    let xor = v1 ^ v2;
    while (xor > 0) {
      bitDiff += xor & 1;
      xor >>= 1;
    }
  }

  const percentage = totalBits > 0 ? (bitDiff / totalBits) * 100 : 0;
  return { bitDiff, totalBits, percentage };
}

/**
 * Renders a 5x5 Identicon matrix array of RGBA colors from hex string
 */
export function generateIdenticonColors(hex: string): string[] {
  const cleanHex = hex.toLowerCase().replace(/[^a-f0-9]/g, '');
  const grid: string[] = [];

  for (let i = 0; i < 25; i++) {
    const charCode1 = cleanHex.charCodeAt(i % cleanHex.length) || 0;
    const charCode2 = cleanHex.charCodeAt((i * 3) % cleanHex.length) || 0;
    const charCode3 = cleanHex.charCodeAt((i * 7) % cleanHex.length) || 0;

    const r = (charCode1 * 37) % 256;
    const g = (charCode2 * 53) % 256;
    const b = (charCode3 * 79) % 256;

    // Symmetric 5x5 check
    const row = Math.floor(i / 5);
    const col = i % 5;
    const mirrorCol = 4 - col;
    
    // Make symmetrical identicon
    const effectiveCol = Math.min(col, mirrorCol);
    const cellSeed = (cleanHex.charCodeAt((row * 3 + effectiveCol) % cleanHex.length) || 0);

    if (cellSeed % 2 === 0) {
      grid.push(`rgb(${r}, ${g}, ${b})`);
    } else {
      grid.push('#111827'); // dark space
    }
  }

  return grid;
}
