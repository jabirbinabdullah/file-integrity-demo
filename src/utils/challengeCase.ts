/**
 * Synthetic case files for the challenge (lab P6). Practice only: everything here,
 * including the answers, can be read by students.
 *
 * The signature was made once with a throwaway RSA-3072 key; the private key was
 * never written to disk. Changing the signed manifest needs a new key pair,
 * signature and the fingerprint printed in the lab sheet.
 */

const bytes = (text: string) => new TextEncoder().encode(text);
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/** A ZIP local file header with one entry name; not a complete archive. */
const zipStart = (entry: string) =>
  new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, ...Array<number>(21).fill(0), entry.length, 0, 0, 0, ...bytes(entry)]);

const PNG_1X1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAA' +
  'AABJRU5ErkJggg==';

const SIGNATURE =
  'dChavAW5i8VT99QyeUauPj7vLRJt/YUjHtYhxL+C+n9thqyW0TWuM1opgZRdV05nxsyr4NTO8QA0JvyMfC2hulBsip2ZfbMsCzRT' +
  'JizbXUwqi6AYE+cWbOOcg7O4YS8JXeHLDNXWsLdAchhWpkVeFcLzOD5E0viBwkeH0obCTp5pdtTd/yJaWKS+tfosyqNefaO3O0f3' +
  'iR5vgTkQbedn4s7csyfEYQ3YKrE8pBL1G0i7dVw3hjO8yD0r9eoMPFw3yQnFhLH3452TcfYp5r1FCM0tyBEKnkDN282e7VeJh4E4' +
  'om0v/QUb6N99u0Wbjm7U2aS59JPNhUwX8D5wJQcjZsrpy7FNEAAX2UtrxlcQhzEZ9vuj9ZYBv3CdZhmcfTkRnkpp+Fj0BfjJGSYI' +
  'S5LW52TM6Qgzam4tiJmJKMmMUKzgcQDsjzsab3+dtY0RWe7rfDNUhT3E82QfRw4CMo24Xv+j+Y8F3y6SHp3foZmSisa7gg2ZAGhz' +
  'VbTGM42U7Jc8';

export const PUBLIC_KEY_PEM = "-----BEGIN PUBLIC KEY-----\nMIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAm8U78SG/G/ehwArO1HSF\nlyRJs2BrkOnHgZk3tSIBYpH9PkOv7jiXWa0/90N4a6tStvAWV05t4stycdN6Ddal\nKCsTIP59gD2k1QWqny8HFqxWgVyKuBV9uvF1ccjFOTecqC7f8jqz3Cc+8hBc8W9l\nKZI8N+rSrwTM+nfUxlYRmXh7ddFuL/vNm0XK7SvId2uwvuCzS7/Q4lawn0OkMQ/P\nKKbax9s66MYRFjAg09MAfNk7Y2cI2s31NUIeSKtL995eU9q9lgvqvnl3oiyj8Brf\nMNmTotGl8Ter8K1gvRMPcS2Xx1hVhvBxn8kiyOGa9uQrwxL0ulH7D8/rcLATR6Qq\nqGk+bXaw4Z9gAJdub5UZIYQVqZm/7AmGViKEmmfefNVKtyqeUf2mUa/Yx8OKYEVd\n+RER0W6zjsC7ppjTuBkiIZmHG30jmy2TbonejKwD4e1/ZcSyYSVEwp1hucnLqj8e\nCQ9mv2KI2dq0NBFv1WBVNFr+f3kRnORse0eFF0eUrblvAgMBAAE=\n-----END PUBLIC KEY-----\n";

export const EVIDENCE_FILES = [
  { name: 'transfer-log.csv', content: () => bytes("time,user,action,amount\n09:14,user01,transfer,150000\n10:02,user02,transfer,25000\n") },
  { name: 'site-photo.jpg', content: () => zipStart('notes.txt') },
  { name: 'report.docx', content: () => zipStart('[Content_Types].xml') },
  { name: 'badge.png', content: () => fromBase64(PNG_1X1) },
  { name: 'receipt.pdf', content: () => bytes('%PDF-1.4\n% Synthetic receipt for a classroom exercise.\n') },
];

export const MANIFESTS = [
  { name: 'manifest-1.txt', text: "6c0b0ce620eae4efbbeae155cb9debecb331bc16a3001d558fe225aab78f1336  transfer-log.csv\n6b9422f5d184918561f0a1308aeff1adc992851195bb4520e9237f9e7bbb2ac2  site-photo.jpg\nbb9fa3ed54b889affe681d878bde97115352139a330c113a08ed332cf0cd0d55  report.docx\n6b7fa434f92a8b80aab02d9bf1a12e49ffcae424e4013a1c4f68b67e3d2bbcd0  badge.png\n" },
  { name: 'manifest-2.txt', text: "907fefc7c13a3e36944a70d1d08e22029e85b46bfdfb40a5be72d124c775d48c  transfer-log.csv\n6b9422f5d184918561f0a1308aeff1adc992851195bb4520e9237f9e7bbb2ac2  site-photo.jpg\nbb9fa3ed54b889affe681d878bde97115352139a330c113a08ed332cf0cd0d55  report.docx\n6b7fa434f92a8b80aab02d9bf1a12e49ffcae424e4013a1c4f68b67e3d2bbcd0  badge.png\n" },
];

/** Fits manifest-2.txt only. */
export const signatureBytes = () => fromBase64(SIGNATURE);
