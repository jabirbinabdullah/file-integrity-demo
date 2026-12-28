import { describe, expect, it } from 'vitest';
import { CONCLUSIONS, isComplete, score, type Answers } from './challengeScore';

// Written out here, not derived from the key, so a changed answer makes a test fail.
const correct = (): Answers => ({
  status: {
    'transfer-log.csv': 'differs',
    'site-photo.jpg': 'matches',
    'report.docx': 'matches',
    'badge.png': 'matches',
    'receipt.pdf': 'unknown',
  },
  type: {
    'transfer-log.csv': 'unknown',
    'site-photo.jpg': 'contradicts',
    'report.docx': 'fits',
    'badge.png': 'fits',
    'receipt.pdf': 'fits',
  },
  signed: 'manifest-2.txt',
  ticked: [1, 3],
});

const allWrong = (): Answers => ({
  status: {
    'transfer-log.csv': 'matches',
    'site-photo.jpg': 'differs',
    'report.docx': 'unknown',
    'badge.png': 'differs',
    'receipt.pdf': 'matches',
  },
  type: {
    'transfer-log.csv': 'fits',
    'site-photo.jpg': 'fits',
    'report.docx': 'contradicts',
    'badge.png': 'unknown',
    'receipt.pdf': 'contradicts',
  },
  signed: 'manifest-1.txt',
  ticked: [0, 2, 4],
});

// Two findings per file, one for the signature, one per conclusion.
const TOTAL = 5 * 2 + 1 + 5;
const wrongLabels = (answers: Answers) => score(answers).filter((f) => !f.correct).map((f) => f.label);

describe('score', () => {
  it('marks every finding correct for the right answers', () => {
    expect(score(correct())).toHaveLength(TOTAL);
    expect(wrongLabels(correct())).toEqual([]);
  });

  it('marks every finding wrong for all wrong answers', () => {
    expect(wrongLabels(allWrong())).toHaveLength(TOTAL);
  });

  it('gives every finding a label and an explanation', () => {
    for (const finding of score(correct())) {
      expect(finding.label).not.toBe('');
      expect(finding.why).not.toBe('');
    }
    expect(new Set(score(correct()).map((f) => f.label)).size).toBe(TOTAL);
  });

  it('marks only the wrong parts of a partly right answer', () => {
    const answers = correct();
    answers.status['receipt.pdf'] = 'matches';
    answers.type['site-photo.jpg'] = 'fits';
    answers.signed = 'neither';
    answers.ticked = [1, 0]; // one justified conclusion missed, one unjustified ticked
    expect(wrongLabels(answers)).toEqual([
      'site-photo.jpg: type and extension',
      'receipt.pdf: compared with the signed manifest',
      'Which manifest the signature supports',
      `Not justified: ${CONCLUSIONS[0].text}`,
      `Justified: ${CONCLUSIONS[3].text}`,
    ]);
  });

  it('does not depend on the order in which conclusions were ticked', () => {
    expect(wrongLabels({ ...correct(), ticked: [3, 1] })).toEqual([]);
  });

  it('counts missing answers as wrong, and unticked unjustified conclusions as right', () => {
    const findings = score({ status: {}, type: {}, ticked: [] });
    expect(findings).toHaveLength(TOTAL);
    expect(findings.filter((f) => f.correct)).toHaveLength(3);
  });
});

describe('isComplete', () => {
  it('accepts a full answer, right or wrong', () => {
    expect(isComplete(correct())).toBe(true);
    expect(isComplete(allWrong())).toBe(true);
  });

  it('does not require any conclusion to be ticked', () => {
    expect(isComplete({ ...correct(), ticked: [] })).toBe(true);
  });

  it('rejects an empty answer', () => {
    expect(isComplete({ status: {}, type: {}, ticked: [] })).toBe(false);
  });

  it('rejects a missing manifest choice', () => {
    expect(isComplete({ ...correct(), signed: undefined })).toBe(false);
  });

  it.each(Object.keys(correct().status))('rejects a missing status or type for %s', (name) => {
    const noStatus = correct();
    delete noStatus.status[name];
    const noType = correct();
    delete noType.type[name];
    expect(isComplete(noStatus)).toBe(false);
    expect(isComplete(noType)).toBe(false);
  });
});
