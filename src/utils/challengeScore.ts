/** Answers and feedback for the challenge. Readable by students: practice only. */

export type Status = 'differs' | 'matches' | 'unknown';
export type TypeFit = 'fits' | 'contradicts' | 'unknown';
export type ManifestChoice = 'manifest-1.txt' | 'manifest-2.txt' | 'neither';

export interface Answers {
  status: Record<string, Status | undefined>;
  type: Record<string, TypeFit | undefined>;
  signed?: ManifestChoice;
  /** Indexes of the conclusions the student ticked. */
  ticked: number[];
}

export const FILE_KEY: Record<string, { status: Status; type: TypeFit; why: string }> = {
  'transfer-log.csv': {
    status: 'differs',
    type: 'unknown',
    why: 'Its hash is not the one in the signed manifest; only the unsigned manifest accepts it. A text file has no signature to check. The mismatch does not show who changed it, when or why.',
  },
  'site-photo.jpg': {
    status: 'matches',
    type: 'contradicts',
    why: 'The bytes are those listed, but they start like a ZIP, not a JPEG. It was odd already when the manifest was made.',
  },
  'report.docx': {
    status: 'matches',
    type: 'fits',
    why: 'The hash matches and a ZIP container fits .docx. What is inside was not checked.',
  },
  'badge.png': { status: 'matches', type: 'fits', why: 'The hash matches and the first bytes are a PNG\'s. That does not show the picture is genuine.' },
  'receipt.pdf': {
    status: 'unknown',
    type: 'fits',
    why: 'It is not listed in either manifest, so there is nothing to compare it with.',
  },
};

export const SIGNED_KEY: { answer: ManifestChoice; why: string } = {
  answer: 'manifest-2.txt',
  why: 'The signature is valid for manifest-2.txt only. manifest-1.txt passes every listed file, but nothing vouches for it.',
};

export const CONCLUSIONS = [
  {
    text: 'Someone deliberately altered transfer-log.csv to hide something.',
    supported: false,
    why: 'Hashes show a difference, not a person or an intention.',
  },
  {
    text: 'transfer-log.csv is not byte for byte the file listed in the signed manifest.',
    supported: true,
    why: 'This is exactly what the hash and the valid signature show.',
  },
  {
    text: 'The valid signature proves which person made manifest-2.txt.',
    supported: false,
    why: 'It shows that the matching private key signed those bytes, not who used it, or when.',
  },
  {
    text: 'Passing a manifest whose origin cannot be checked proves little.',
    supported: true,
    why: 'Whoever changes a file can also rewrite an unsigned manifest.',
  },
  {
    text: 'site-photo.jpg was changed after it was listed.',
    supported: false,
    why: 'Its hash matches. The odd extension was there when it was listed.',
  },
];

export function isComplete(answers: Answers): boolean {
  return Object.keys(FILE_KEY).every((name) => answers.status[name] && answers.type[name]) && answers.signed !== undefined;
}

export interface Finding {
  label: string;
  correct: boolean;
  why: string;
}

/** One finding per judgement; a conclusion is right when ticked exactly if it is supported. */
export function score(answers: Answers): Finding[] {
  const files = Object.entries(FILE_KEY).flatMap(([name, key]) => [
    { label: `${name}: compared with the signed manifest`, correct: answers.status[name] === key.status, why: key.why },
    { label: `${name}: type and extension`, correct: answers.type[name] === key.type, why: key.why },
  ]);
  return [
    ...files,
    { label: 'Which manifest the signature supports', correct: answers.signed === SIGNED_KEY.answer, why: SIGNED_KEY.why },
    ...CONCLUSIONS.map((c, i) => ({
      label: `${c.supported ? 'Justified' : 'Not justified'}: ${c.text}`,
      correct: answers.ticked.includes(i) === c.supported,
      why: c.why,
    })),
  ];
}
