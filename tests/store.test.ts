import { describe, expect, test } from 'vitest';
import { dropStaleRun, loadProgress, resetProgress, saveProgress } from '../src/progress/store.ts';
import type { Progress, Question, Run } from '../src/data/types.ts';

const KEY = 'examforti:v1';
const empty: Progress = { v: 1, answers: {}, bookmarks: [], run: null };
const run: Run = {
  selection: 'all',
  order: [2, 1],
  optionOrder: { 1: ['B', 'A'], 2: ['A', 'C', 'B'] },
  position: 1,
  selected: { 2: ['C'] },
};
const saved: Progress = { v: 1, answers: { 2: { selected: ['C'] } }, bookmarks: [1], run };

function stub(raw?: string): Storage {
  const items = new Map<string, string>(raw === undefined ? [] : [[KEY, raw]]);
  return {
    get length() { return items.size; },
    key: (i) => [...items.keys()][i] ?? null,
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
    removeItem: (k) => void items.delete(k),
    clear: () => items.clear(),
  };
}

describe('load, save, reset', () => {
  test('saved progress loads back from the examforti:v1 key', () => {
    const storage = stub();
    saveProgress(saved, storage);
    expect(JSON.parse(storage.getItem(KEY)!)).toEqual(saved);
    expect(loadProgress(storage)).toEqual(saved);
  });

  test.each([
    ['missing', undefined],
    ['not JSON', '{oops'],
    ['another version', JSON.stringify({ ...saved, v: 2 })],
    ['null', 'null'],
    ['a number', '5'],
    ['no answers', '{"v":1,"bookmarks":[],"run":null}'],
    ['a null answer', '{"v":1,"answers":{"1":null},"bookmarks":[],"run":null}'],
    ['selected not a list', '{"v":1,"answers":{"1":{"selected":"A"}},"bookmarks":[],"run":null}'],
    ['bookmarks not numbers', '{"v":1,"answers":{},"bookmarks":["1"],"run":null}'],
  ])('%s → empty progress', (_name, raw) => {
    expect(loadProgress(stub(raw))).toEqual(empty);
  });

  test('storage that throws → empty progress', () => {
    const blocked = { ...stub(), getItem: () => { throw new Error('SecurityError'); } };
    expect(loadProgress(blocked)).toEqual(empty);
  });

  test.each([
    ['not an object', 'x'],
    ['unknown selection', { ...run, selection: 'exam' }],
    ['order not a list', { ...run, order: 3 }],
    ['optionOrder missing', { ...run, optionOrder: undefined }],
    ['optionOrder entry not a list', { ...run, optionOrder: { 1: 'AB' } }],
    ['position past the end', { ...run, position: 3 }],
    ['position not an integer', { ...run, position: 0.5 }],
    ['selected null', { ...run, selected: null }],
  ])('malformed run (%s) is dropped, answers and bookmarks kept', (_name, bad) => {
    expect(loadProgress(stub(JSON.stringify({ ...saved, run: bad })))).toEqual({ ...saved, run: null });
  });

  test('reset clears the key and returns empty progress', () => {
    const storage = stub(JSON.stringify(saved));
    expect(resetProgress(storage)).toEqual(empty);
    expect(storage.getItem(KEY)).toBeNull();
  });
});

describe('dropStaleRun', () => {
  const question = (number: number, letters: ('A' | 'B' | 'C')[]): Question => ({
    number,
    stem: 'made up',
    exhibits: [],
    options: letters.map((letter) => ({ letter, text: 'made up' })),
    pick: 1,
    answer: ['A'],
    examtopics: ['A'],
    votes: null,
    explanation: 'made up',
  });
  const questions = [question(1, ['A', 'B']), question(2, ['A', 'B', 'C'])];

  test('keeps a run that matches the questions, and progress with no run', () => {
    expect(dropStaleRun(saved, questions)).toEqual(saved);
    expect(dropStaleRun(empty, questions)).toEqual(empty);
  });

  test.each([
    ['a number that is not a question', { ...run, order: [2, 9] }],
    ['a number with no optionOrder', { ...run, optionOrder: { 2: run.optionOrder[2] } }],
    ['too few letters', { ...run, optionOrder: { ...run.optionOrder, 2: ['A', 'B'] } }],
    ['a letter the question lacks', { ...run, optionOrder: { ...run.optionOrder, 1: ['A', 'C'] } }],
    ['a repeated letter', { ...run, optionOrder: { ...run.optionOrder, 1: ['A', 'A'] } }],
    ['an extra entry for no question', { ...run, optionOrder: { ...run.optionOrder, 9: ['A'] } }],
  ] as [string, Run][])('drops the run on %s, keeping the rest without mutating', (_name, bad) => {
    const before = Object.freeze({ ...saved, run: bad });
    expect(dropStaleRun(before, questions)).toEqual({ ...saved, run: null });
    expect(before.run).toBe(bad);
  });
});
