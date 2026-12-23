/**
 * Published colliding inputs, replayed for lab P3. Nothing here generates a collision.
 *
 * MD5: two 128-byte blocks published by Peter Selinger,
 * https://www.mscs.dal.ca/~selinger/md5collision/ (no licence is stated there).
 *
 * SHA-1: the first 320 bytes of shattered-1.pdf and shattered-2.pdf (the SHAttered
 * attack, https://shattered.io/), copied from the test folder of
 * https://github.com/cr-marcstevens/sha1collisiondetection. The excerpts are not
 * openable PDFs. That repository's licence:
 *
 * MIT License
 *
 * Copyright (c) 2017:
 *     Marc Stevens
 *     Cryptology Group
 *     Centrum Wiskunde & Informatica
 *     P.O. Box 94079, 1090 GB Amsterdam, Netherlands
 *     marc@marc-stevens.nl
 *
 *     Dan Shumow
 *     Microsoft Research
 *     danshu@microsoft.com
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export interface CollisionPair {
  id: 'md5' | 'sha1';
  /** The algorithm that cannot tell the two apart. */
  algorithm: 'md5' | 'sha1';
  title: string;
  hex: [string, string];
}

export const COLLISION_PAIRS: CollisionPair[] = [
  {
    id: 'md5',
    algorithm: 'md5',
    title: 'MD5 collision (two 128-byte blocks)',
    hex: [
    'd131dd02c5e6eec4693d9a0698aff95c2fcab58712467eab4004583eb8fb7f89' +
    '55ad340609f4b30283e488832571415a085125e8f7cdc99fd91dbdf280373c5b' +
    'd8823e3156348f5bae6dacd436c919c6dd53e2b487da03fd02396306d248cda0' +
    'e99f33420f577ee8ce54b67080a80d1ec69821bcb6a8839396f9652b6ff72a70',
    'd131dd02c5e6eec4693d9a0698aff95c2fcab50712467eab4004583eb8fb7f89' +
    '55ad340609f4b30283e4888325f1415a085125e8f7cdc99fd91dbd7280373c5b' +
    'd8823e3156348f5bae6dacd436c919c6dd53e23487da03fd02396306d248cda0' +
    'e99f33420f577ee8ce54b67080280d1ec69821bcb6a8839396f965ab6ff72a70',
    ],
  },
  {
    id: 'sha1',
    algorithm: 'sha1',
    title: 'SHA-1 collision (SHAttered, first 320 bytes)',
    hex: [
    '255044462d312e330a25e2e3cfd30a0a0a312030206f626a0a3c3c2f57696474' +
    '682032203020522f4865696768742033203020522f547970652034203020522f' +
    '537562747970652035203020522f46696c7465722036203020522f436f6c6f72' +
    '53706163652037203020522f4c656e6774682038203020522f42697473506572' +
    '436f6d706f6e656e7420383e3e0a73747265616d0affd8fffe00245348412d31' +
    '20697320646561642121212121852fec092339759c39b1a1c63c4c97e1fffe01' +
    '7346dc9166b67e118f029ab621b2560ff9ca67cca8c7f85ba84c79030c2b3de2' +
    '18f86db3a90901d5df45c14f26fedfb3dc38e96ac22fe7bd728f0e45bce046d2' +
    '3c570feb141398bb552ef5a0a82be331fea48037b8b5d71f0e332edf93ac3500' +
    'eb4ddc0decc1a864790c782c76215660dd309791d06bd0af3f98cda4bc4629b1',
    '255044462d312e330a25e2e3cfd30a0a0a312030206f626a0a3c3c2f57696474' +
    '682032203020522f4865696768742033203020522f547970652034203020522f' +
    '537562747970652035203020522f46696c7465722036203020522f436f6c6f72' +
    '53706163652037203020522f4c656e6774682038203020522f42697473506572' +
    '436f6d706f6e656e7420383e3e0a73747265616d0affd8fffe00245348412d31' +
    '20697320646561642121212121852fec092339759c39b1a1c63c4c97e1fffe01' +
    '7f46dc93a6b67e013b029aaa1db2560b45ca67d688c7f84b8c4c791fe02b3df6' +
    '14f86db1690901c56b45c1530afedfb76038e972722fe7ad728f0e4904e046c2' +
    '30570fe9d41398abe12ef5bc942be33542a4802d98b5d70f2a332ec37fac3514' +
    'e74ddc0f2cc1a874cd0c78305a21566461309789606bd0bf3f98cda8044629a1',
    ],
  },
];

const fromHex = (hex: string) => Uint8Array.from(hex.match(/../g)!, (b) => parseInt(b, 16));

/** The two files of a pair. `suffix` is appended to both. */
export function collisionFiles(pair: CollisionPair, suffix = ''): [File, File] {
  const file = (hex: string, n: number) => new File([fromHex(hex), suffix], `${pair.id}-collision-${n}.bin`);
  return [file(pair.hex[0], 1), file(pair.hex[1], 2)];
}
