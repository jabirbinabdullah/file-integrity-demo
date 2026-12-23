import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computeFileHashes, type HashResult } from './hashUtils';

// Stand-in for the browser Worker. It hashes nothing: each test sends the replies.
class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  url: URL;
  options: unknown;
  constructor(url: URL, options: unknown) {
    this.url = url;
    this.options = options;
    FakeWorker.instances.push(this);
  }
}

const HASHES: HashResult = { md5: 'm', sha1: 's1', sha256: 's256', sha512: 's512' };
const file = new File(['abc'], 'abc.txt');

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => vi.unstubAllGlobals());

/** Starts a run and returns the worker it created. */
function start(onProgress?: (p: number) => void, signal?: AbortSignal) {
  const result = computeFileHashes(file, onProgress, signal);
  expect(FakeWorker.instances).toHaveLength(1);
  return { result, worker: FakeWorker.instances[0] };
}

describe('computeFileHashes with a Worker', () => {
  it('sends the file to a module worker', async () => {
    const { result, worker } = start();
    expect(worker.url.pathname).toMatch(/hash\.worker\.ts$/);
    expect(worker.options).toEqual({ type: 'module' });
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith(file);
    expect(worker.terminate).not.toHaveBeenCalled();
    worker.onmessage!({ data: { type: 'done', hashes: HASHES } });
    await result;
  });

  it('forwards progress, resolves on done and terminates', async () => {
    const progress: number[] = [];
    const { result, worker } = start((p) => progress.push(p));
    worker.onmessage!({ data: { type: 'progress', percentage: 50 } });
    worker.onmessage!({ data: { type: 'progress', percentage: 100 } });
    worker.onmessage!({ data: { type: 'done', hashes: HASHES } });
    await expect(result).resolves.toEqual(HASHES);
    expect(progress).toEqual([50, 100]);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it.each<[string, (w: FakeWorker) => void, string]>([
    ['an error message', (w) => w.onmessage!({ data: { type: 'error', message: 'read failed' } }), 'read failed'],
    ['a crash', (w) => w.onerror!({ message: 'boom' }), 'boom'],
    ['a crash without a message', (w) => w.onerror!({ message: '' }), 'The hashing worker failed'],
    ['an unreadable message', (w) => w.onmessageerror!(), 'unreadable message'],
  ])('rejects on %s and terminates', async (_name, fail, message) => {
    const { result, worker } = start();
    fail(worker);
    await expect(result).rejects.toThrow(message);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('terminates when the file cannot be sent', async () => {
    class Refusing extends FakeWorker {
      override postMessage = vi.fn(() => {
        throw new Error('cannot clone');
      });
    }
    vi.stubGlobal('Worker', Refusing);
    const { result, worker } = start();
    await expect(result).rejects.toThrow('cannot clone');
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('rejects with AbortError on abort and terminates', async () => {
    const run = new AbortController();
    const { result, worker } = start(undefined, run.signal);
    run.abort();
    await expect(result).rejects.toMatchObject({ name: 'AbortError' });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('creates no worker when already aborted', async () => {
    await expect(computeFileHashes(file, undefined, AbortSignal.abort())).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(FakeWorker.instances).toHaveLength(0);
  });

  it('removes its abort listener after finishing', async () => {
    const run = new AbortController();
    const remove = vi.spyOn(run.signal, 'removeEventListener');
    const { result, worker } = start(undefined, run.signal);
    worker.onmessage!({ data: { type: 'done', hashes: HASHES } });
    await result;
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
    run.abort();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
});
