import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const postMessage = vi.fn();
const scope: { postMessage: typeof postMessage; onmessage?: (event: { data: unknown }) => Promise<void> } = {
  postMessage,
};

beforeEach(async () => {
  postMessage.mockClear();
  vi.stubGlobal('self', scope);
  vi.resetModules();
  await import('./hash.worker');
});
afterEach(() => vi.unstubAllGlobals());

describe('hash.worker', () => {
  it('posts progress and then the published digests of "abc"', async () => {
    await scope.onmessage!({ data: new File(['abc'], 'abc.txt') });
    // RFC 1321 (MD5) and FIPS 180 examples (SHA).
    expect(postMessage.mock.calls.map(([m]) => m)).toEqual([
      { type: 'progress', percentage: 100 },
      {
        type: 'done',
        hashes: {
          md5: '900150983cd24fb0d6963f7d28e17f72',
          sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
          sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
          sha512:
            'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a' +
            '2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
        },
      },
    ]);
  });

  it('posts an error message when the file cannot be read', async () => {
    const broken = { size: 1, slice: () => ({ arrayBuffer: () => Promise.reject(new Error('unreadable')) }) };
    await scope.onmessage!({ data: broken });
    expect(postMessage).toHaveBeenCalledExactlyOnceWith({ type: 'error', message: 'unreadable' });
  });
});
