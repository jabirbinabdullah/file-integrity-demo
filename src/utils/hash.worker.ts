import { hashFileInChunks } from './fileHash';
import type { HashResult } from './hashUtils';

export type WorkerReply =
  | { type: 'progress'; percentage: number }
  | { type: 'done'; hashes: HashResult }
  | { type: 'error'; message: string };

const reply = (message: WorkerReply) => self.postMessage(message);

self.onmessage = async (event: MessageEvent<File>) => {
  try {
    const hashes = await hashFileInChunks(event.data, (percentage) => reply({ type: 'progress', percentage }));
    reply({ type: 'done', hashes });
  } catch (error) {
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
