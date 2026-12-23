/// <reference types="node" />
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { compareBytes } from './byteDiff';
import { COLLISION_PAIRS, collisionFiles } from './collisionSamples';
import { computeFileHashes } from './hashUtils';

// Expected values are fixed here, computed independently of the app.
// The MD5 of the first pair is the one published with Selinger's blocks.
const EXPECTED = [
  {
    id: 'md5',
    algorithm: 'md5',
    size: 128,
    weak: '79054025255fb1a26e4bc422aef54eb4',
    sha256: [
      '8d12236e5c4ed9f4e790db4d868fd5c399df267e18ff65c1107c328228cffc98',
      'b9fef2a8fc93b05e7701e97196fda6c4fbeea25ff8e64fdfee7015eca8fa617d',
    ],
    diff: { count: 6, first: 19, last: 123 },
  },
  {
    id: 'sha1',
    algorithm: 'sha1',
    size: 320,
    weak: 'f92d74e3874587aaf443d1db961d4e26dde13e9c',
    sha256: [
      'cac8644dba1a9aef70cc268f3794036a2be5b5107109ad742247858fd1a36990',
      '842a2c7d2f85b25998d5e43fcced0ba3ca570ee0d36bedb23a815d79e614f646',
    ],
    diff: { count: 62, first: 192, last: 319 },
  },
] as const;

const bytesOf = async (file: Blob) => new Uint8Array(await file.arrayBuffer());
const digest = (algorithm: string, data: Uint8Array) => createHash(algorithm).update(data).digest('hex');

it('has exactly the MD5 and SHA-1 pairs', () => {
  expect(COLLISION_PAIRS.map((p) => [p.id, p.algorithm])).toEqual(EXPECTED.map((e) => [e.id, e.algorithm]));
});

describe.each(EXPECTED)('$id collision pair', ({ id, algorithm, size, weak, sha256, diff }) => {
  const pair = COLLISION_PAIRS.find((p) => p.id === id)!;

  it('is two different files of the published size', async () => {
    const files = collisionFiles(pair);
    expect(files.map((f) => f.name)).toEqual([`${id}-collision-1.bin`, `${id}-collision-2.bin`]);
    expect(files.map((f) => f.size)).toEqual([size, size]);
    const [a, b] = await Promise.all(files.map(bytesOf));
    expect(a).not.toEqual(b);
  });

  it(`has the same ${algorithm} and different SHA-256 (node:crypto)`, async () => {
    const data = await Promise.all(collisionFiles(pair).map(bytesOf));
    expect(data.map((d) => digest(algorithm, d))).toEqual([weak, weak]);
    expect(data.map((d) => digest('sha256', d))).toEqual(sha256);
  });

  it('gives the same result through computeFileHashes', async () => {
    const [a, b] = await Promise.all(collisionFiles(pair).map((f) => computeFileHashes(f)));
    expect([a[algorithm], b[algorithm]]).toEqual([weak, weak]);
    expect([a.sha256, b.sha256]).toEqual(sha256);
    expect(a.sha512).not.toBe(b.sha512);
  });

  it('keeps the weak hash equal after the same suffix is appended', async () => {
    const suffix = 'bukti tambahan\n';
    const plain = await Promise.all(collisionFiles(pair).map(bytesOf));
    const files = collisionFiles(pair, suffix);
    const data = await Promise.all(files.map(bytesOf));

    // The files really are the originals followed by the suffix.
    const tail = new TextEncoder().encode(suffix);
    data.forEach((d, i) => expect(d).toEqual(new Uint8Array([...plain[i], ...tail])));

    const [wa, wb] = data.map((d) => digest(algorithm, d));
    expect(wa).toBe(wb);
    expect(wa).not.toBe(weak);
    const [sa, sb] = data.map((d) => digest('sha256', d));
    expect(sa).not.toBe(sb);

    const [a, b] = await Promise.all(files.map((f) => computeFileHashes(f)));
    expect([a[algorithm], b[algorithm]]).toEqual([wa, wb]);
    expect([a.sha256, b.sha256]).toEqual([sa, sb]);
  });

  it('differs at the expected positions', async () => {
    expect(await compareBytes(...collisionFiles(pair))).toEqual(diff);
    // A shared suffix adds no differences.
    expect(await compareBytes(...collisionFiles(pair, 'suffix'))).toEqual(diff);
  });
});
