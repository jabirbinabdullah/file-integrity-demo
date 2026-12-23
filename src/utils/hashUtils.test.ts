/// <reference types="node" />
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  calculateBitDifference,
  computeFileHashes,
  computeStringHashes,
  isWeakAlgorithm,
} from './hashUtils';

// Digests of zero bytes: RFC 1321 (MD5) and NIST examples (SHA-1, SHA-2);
// cross-checked with md5sum, sha1sum, sha256sum and sha512sum.
const EMPTY_DIGESTS = {
  md5: 'd41d8cd98f00b204e9800998ecf8427e',
  sha1: 'da39a3ee5e6b4b0d3255bfef95601890afd80709',
  sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  sha512:
    'cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce' +
    '47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e',
};

// Independent reference implementation for inputs without a published vector.
function nodeDigests(data: Uint8Array) {
  const digest = (algorithm: string) => createHash(algorithm).update(data).digest('hex');
  return {
    md5: digest('md5'),
    sha1: digest('sha1'),
    sha256: digest('sha256'),
    sha512: digest('sha512'),
  };
}

describe('computeStringHashes', () => {
  // Test vector "abc": RFC 1321 (MD5) and FIPS 180 examples (SHA-1, SHA-2).
  it('matches the published digests of "abc"', async () => {
    expect(await computeStringHashes('abc')).toEqual({
      md5: '900150983cd24fb0d6963f7d28e17f72',
      sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
      sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      sha512:
        'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a' +
        '2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
    });
  });

  it('matches the published digests of the empty string', async () => {
    expect(await computeStringHashes('')).toEqual(EMPTY_DIGESTS);
  });
});

describe('computeFileHashes', () => {
  it('matches the published digests for an empty file', async () => {
    expect(await computeFileHashes(new File([], 'empty.bin'))).toEqual(EMPTY_DIGESTS);
  });

  it('matches node:crypto for a file spanning several 2 MB chunks', async () => {
    // Two full chunks plus a partial one. The period of 251 does not divide the
    // chunk size, so dropped, repeated or reordered chunks change the digest.
    const data = new Uint8Array(2 * 2 * 1024 * 1024 + 123);
    for (let i = 0; i < data.length; i++) data[i] = i % 251;
    const progress: number[] = [];

    const result = await computeFileHashes(new File([data], 'big.bin'), (p) => progress.push(p));

    expect(result).toEqual(nodeDigests(data));
    expect(progress).toEqual([49, 99, 100]);
  });
});

describe('isWeakAlgorithm', () => {
  it.each(['MD5', 'SHA-1'])('reports %s as weak', (name) => {
    expect(isWeakAlgorithm(name)).toBe(true);
  });

  it.each(['SHA-256', 'SHA-512'])('does not report %s as weak', (name) => {
    expect(isWeakAlgorithm(name)).toBe(false);
  });
});

describe('calculateBitDifference', () => {
  it('reports no difference for identical digests', () => {
    const hex = EMPTY_DIGESTS.sha256;
    expect(calculateBitDifference(hex, hex)).toEqual({ bitDiff: 0, totalBits: 256, percentage: 0 });
  });

  it('reports every bit for complementary input', () => {
    expect(calculateBitDifference('00ff', 'ff00')).toEqual({
      bitDiff: 16,
      totalBits: 16,
      percentage: 100,
    });
  });

  it('counts a known partial difference', () => {
    // 0^1 = 0001 (1 bit), f^c = 0011 (2 bits), a^a = 0, 5^2 = 0111 (3 bits)
    expect(calculateBitDifference('0fa5', '1ca2')).toEqual({
      bitDiff: 6,
      totalBits: 16,
      percentage: 37.5,
    });
  });

  it('ignores letter case', () => {
    expect(calculateBitDifference('ABCDEF', 'abcdef').bitDiff).toBe(0);
  });

  it('compares only the common prefix of unequal lengths', () => {
    expect(calculateBitDifference('f0', '00ff')).toEqual({
      bitDiff: 4,
      totalBits: 8,
      percentage: 50,
    });
  });

  it('returns zeros for empty input', () => {
    expect(calculateBitDifference('', 'ff')).toEqual({ bitDiff: 0, totalBits: 0, percentage: 0 });
  });
});
