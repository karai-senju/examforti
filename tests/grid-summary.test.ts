import { describe, expect, it } from 'vitest';
import type { Progress, Question, Run } from '../src/data/types.ts';
import { cellState } from '../src/ui/grid.ts';
import { wrongInRun } from '../src/ui/summary.ts';

const q = (number: number): Question => ({
  number,
  stem: 's',
  exhibits: [],
  options: [{ letter: 'A', text: 'a' }, { letter: 'B', text: 'b' }],
  pick: 1,
  answer: ['A'],
  examtopics: ['A'],
  votes: null,
  explanation: 'One.',
});
const progress: Progress = { v: 1, answers: { 1: { selected: ['A'] }, 2: { selected: ['B'] } }, bookmarks: [2, 3], run: null };

describe('question grid cell', () => {
  it('says what the latest answer was', () => {
    expect(cellState(q(1), progress, 9)).toEqual({ status: 'right', marked: false, current: false, label: 'Soal 1, benar' });
    expect(cellState(q(4), progress, 9)).toEqual({ status: null, marked: false, current: false, label: 'Soal 4, belum dijawab' });
  });

  it('adds bookmarked and current to the label', () => {
    expect(cellState(q(2), progress, 2).label).toBe('Soal 2, salah, ditandai, saat ini');
    expect(cellState(q(3), progress, 9)).toMatchObject({ status: null, marked: true, label: 'Soal 3, belum dijawab, ditandai' });
  });
});

describe('run summary', () => {
  it("lists only this run's wrong answers, in run order, without skipped questions", () => {
    const run: Run = { selection: 'all', order: [3, 1, 2, 4], optionOrder: {}, position: 4, selected: { 1: ['A'], 2: ['B'], 3: ['B'] } };
    expect(wrongInRun([q(1), q(2), q(3), q(4), q(5)], run).map((x) => x.number)).toEqual([3, 2]);
  });
});
