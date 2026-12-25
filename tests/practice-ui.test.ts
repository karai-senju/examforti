import { describe, expect, it } from 'vitest';
import type { Question } from '../src/data/types.ts';
import { disagreement, optionMark, pickOption } from '../src/ui/practice.ts';

const q: Question = {
  number: 1,
  stem: 'Made up',
  exhibits: [],
  options: [
    { letter: 'A', text: 'a' },
    { letter: 'B', text: 'b' },
    { letter: 'C', text: 'c' },
    { letter: 'D', text: 'd' },
  ],
  pick: 2,
  answer: ['A', 'C'],
  examtopics: ['A', 'C'],
  votes: null,
  explanation: 'Made up',
};

describe('optionMark', () => {
  it('marks right, wrong, missed and untouched options', () => {
    expect((['A', 'B', 'C', 'D'] as const).map((l) => optionMark(q, ['A', 'B'], l))).toEqual(['right', 'wrong', 'missed', null]);
  });
});

describe('pickOption', () => {
  it('replaces the choice for a single question', () => {
    expect(pickOption(['A'], 'B', true, 1)).toEqual(['B']);
  });
  it('adds up to the pick count, ignores more, and removes on uncheck', () => {
    expect(pickOption(['A'], 'B', true, 2)).toEqual(['A', 'B']);
    expect(pickOption(['A', 'B'], 'C', true, 2)).toEqual(['A', 'B']);
    expect(pickOption(['A', 'B'], 'A', false, 2)).toEqual(['B']);
  });
});

describe('disagreement', () => {
  const vote = (answer: Question['answer']) => [{ answer, percent: 100 }];
  it('is null when our key matches ExamTopics and the top vote, or there is no vote', () => {
    expect(disagreement(q)).toBeNull();
    expect(disagreement({ ...q, votes: vote(['A', 'C']) })).toBeNull();
  });
  it('names whoever our key differs from', () => {
    expect(disagreement({ ...q, examtopics: ['A', 'B'] })).toBe('ExamTopics');
    expect(disagreement({ ...q, votes: vote(['B', 'D']) })).toBe('vote komunitas');
    expect(disagreement({ ...q, examtopics: ['A', 'B'], votes: vote(['A', 'B']) })).toBe('ExamTopics dan vote komunitas');
  });
});
