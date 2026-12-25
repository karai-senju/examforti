import { describe, expect, it } from 'vitest';
import type { Question } from '../src/data/types.ts';
import { disagreement, optionMark, pickOption, shortcut } from '../src/ui/practice.ts';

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

describe('shortcut', () => {
  const key = (k: string, mods: Partial<Parameters<typeof shortcut>[0]> = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, ...mods });
  it('maps A–F (either case) to the shown option, Enter to check/next, arrows to move', () => {
    expect(['a', 'B', 'f'].map((k) => shortcut(key(k), 'page'))).toEqual([0, 1, 5]);
    expect(['Enter', 'ArrowLeft', 'ArrowRight'].map((k) => shortcut(key(k), 'page'))).toEqual(['act', 'prev', 'next']);
    expect(['g', ' ', 'Tab', 'Escape'].map((k) => shortcut(key(k), 'page'))).toEqual([null, null, null, null]);
  });
  it('does nothing while another control has focus', () => {
    expect(['a', 'Enter', 'ArrowRight'].map((k) => shortcut(key(k), 'control'))).toEqual([null, null, null]);
  });
  it('leaves the arrows to the browser on a radio or checkbox', () => {
    expect(['a', 'Enter', 'ArrowLeft', 'ArrowRight'].map((k) => shortcut(key(k), 'option'))).toEqual([0, 'act', null, null]);
  });
  it('does nothing with Ctrl, Cmd or Alt held', () => {
    for (const mod of ['ctrlKey', 'metaKey', 'altKey']) expect(shortcut(key('a', { [mod]: true }), 'page')).toBeNull();
  });
});
