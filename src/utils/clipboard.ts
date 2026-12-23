/**
 * Copies text and reports whether it really reached the clipboard. It can fail
 * when permission is denied or the page is not served over HTTPS or localhost.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
