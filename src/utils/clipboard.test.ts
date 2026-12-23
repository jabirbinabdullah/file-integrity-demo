import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText } from './clipboard';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('copyText', () => {
  it('meneruskan teks persis ke clipboard dan mengembalikan true', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const text = '  sha256sum "berkas ü.txt"\n\tbaris kedua  \n';

    await expect(copyText(text)).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(text);
  });

  it('mengembalikan false bila writeText ditolak', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await expect(copyText('abc')).resolves.toBe(false);
    expect(writeText).toHaveBeenCalledWith('abc');
  });

  it('mengembalikan false bila navigator.clipboard tidak ada', async () => {
    vi.stubGlobal('navigator', {});

    await expect(copyText('abc')).resolves.toBe(false);
  });
});
