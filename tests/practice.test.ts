import { describe, expect, test } from 'vitest';
import {
  answer, buildRun, isCorrect, move, shownOptions, summarise, toggleBookmark, toLabels, wrongSet,
} from '../src/engine/practice.ts';
import type { Letter, Progress, Question, RunOptions } from '../src/data/types.ts';

function q(number: number, key: Letter[]): Question {
  return {
    number,
    stem: `made-up ${number}`,
    exhibits: [],
    options: (['A', 'B', 'C', 'D'] as const).map((letter) => ({ letter, text: `option ${letter}` })),
    pick: key.length as Question['pick'],
    answer: key,
    examtopics: key,
    votes: null,
    explanation: 'made up',
  };
}

const questions = [q(1, ['B']), q(2, ['A', 'C']), q(3, ['D']), q(4, ['A']), q(5, ['C'])];
const empty: Progress = { v: 1, answers: {}, bookmarks: [], run: null };
const plain: RunOptions = { selection: 'all', shuffleQuestions: false, shuffleOptions: false, seed: 7 };
const shuffled: RunOptions = { ...plain, shuffleQuestions: true, shuffleOptions: true };
const inRun = (opts: RunOptions = plain): Progress => ({ ...empty, run: buildRun(questions, empty, opts) });

/** Fails the test if anything under test writes to its input. */
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

describe('buildRun', () => {
  test('all: every question ascending, options in original order, at the start', () => {
    const run = buildRun([...questions].reverse(), empty, plain);
    expect(run).toEqual({
      selection: 'all',
      order: [1, 2, 3, 4, 5],
      optionOrder: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [n, ['A', 'B', 'C', 'D']])),
      position: 0,
      selected: {},
    });
  });

  test('bookmarks: ascending, numbers not in the questions dropped', () => {
    const progress = freeze({ ...empty, bookmarks: [4, 99, 2] });
    expect(buildRun(questions, progress, { ...plain, selection: 'bookmarks' }).order).toEqual([2, 4]);
  });

  test('wrong: only the wrong set, ascending', () => {
    const progress: Progress = {
      ...empty,
      answers: { 5: { selected: ['A'] }, 1: { selected: ['B'] }, 3: { selected: ['A'] } },
    };
    expect(buildRun(questions, progress, { ...plain, selection: 'wrong' }).order).toEqual([3, 5]);
  });

  test.each(['wrong', 'bookmarks'] as const)('empty %s selection gives order: []', (selection) => {
    const run = buildRun(questions, empty, { ...shuffled, selection });
    expect(run.order).toEqual([]);
    expect(run.optionOrder).toEqual({});
  });

  test('shuffle is a permutation, deterministic per seed, and differs between seeds', () => {
    const run = buildRun(freeze([...questions]), empty, shuffled);
    expect(buildRun(questions, empty, shuffled)).toEqual(run);
    expect([...run.order].sort()).toEqual([1, 2, 3, 4, 5]);
    for (const n of run.order) expect([...run.optionOrder[n]].sort()).toEqual(['A', 'B', 'C', 'D']);
    const orders = new Set(
      [1, 2, 3, 4, 5].map((seed) => JSON.stringify(buildRun(questions, empty, { ...shuffled, seed }))),
    );
    expect(orders.size).toBe(5);
  });

  test('each shuffle can be switched on by itself', () => {
    const onlyQuestions = buildRun(questions, empty, { ...shuffled, shuffleOptions: false });
    expect(onlyQuestions.order).not.toEqual([1, 2, 3, 4, 5]);
    expect(onlyQuestions.optionOrder[1]).toEqual(['A', 'B', 'C', 'D']);
    const onlyOptions = buildRun(questions, empty, { ...shuffled, shuffleQuestions: false });
    expect(onlyOptions.order).toEqual([1, 2, 3, 4, 5]);
    expect(Object.values(onlyOptions.optionOrder)).not.toEqual(Array(5).fill(['A', 'B', 'C', 'D']));
  });
});

describe('shown labels', () => {
  const run = { ...buildRun(questions, empty, plain), optionOrder: { 2: ['C', 'D', 'A', 'B'] as Letter[] } };

  test('shownOptions relabels from A and keeps the original letter and text', () => {
    expect(shownOptions(questions[1], run)).toEqual([
      { label: 'A', letter: 'C', text: 'option C' },
      { label: 'B', letter: 'D', text: 'option D' },
      { label: 'C', letter: 'A', text: 'option A' },
      { label: 'D', letter: 'B', text: 'option B' },
    ]);
  });

  test('toLabels maps the key, ExamTopics answer and votes, sorted by label', () => {
    expect(toLabels(questions[1], run, freeze<Letter[]>(['A', 'C']))).toEqual(['A', 'C']); // key
    expect(toLabels(questions[1], run, ['A', 'B'])).toEqual(['C', 'D']); // ExamTopics
    expect(toLabels(questions[1], run, ['B', 'C'])).toEqual(['A', 'D']); // a vote
  });

  test('without option shuffle toLabels leaves letters unchanged', () => {
    expect(toLabels(questions[1], buildRun(questions, empty, plain), ['A', 'C'])).toEqual(['A', 'C']);
  });
});

describe('grading', () => {
  test('single and multi are checked in original letters, order-free', () => {
    expect(isCorrect(questions[0], ['B'])).toBe(true);
    expect(isCorrect(questions[0], ['A'])).toBe(false);
    expect(isCorrect(questions[1], freeze<Letter[]>(['C', 'A']))).toBe(true);
    expect(isCorrect(questions[1], ['A'])).toBe(false);
    expect(isCorrect(questions[1], ['A', 'B'])).toBe(false);
    expect(isCorrect(questions[1], ['A', 'A'])).toBe(false);
    expect(isCorrect(questions[1], ['A', 'B', 'C'])).toBe(false);
  });

  test('under shuffled options the key follows the option, not the label', () => {
    const run = buildRun(questions, empty, shuffled);
    const clicked = shownOptions(questions[1], run)
      .filter((o) => o.text === 'option A' || o.text === 'option C')
      .map((o) => o.letter);
    expect(isCorrect(questions[1], clicked)).toBe(true);
  });
});

describe('answer, toggleBookmark, move', () => {
  test('answer records the selection in the run and in answers without touching the input', () => {
    const before = freeze(inRun());
    const after = answer(before, questions[1], freeze<Letter[]>(['A', 'B']));
    expect(after.answers).toEqual({ 2: { selected: ['A', 'B'] } });
    expect(after.run?.selected).toEqual({ 2: ['A', 'B'] });
    expect(before.answers).toEqual({});
  });

  test('re-answering in a run: the latest selection wins', () => {
    const once = freeze(answer(inRun(), questions[0], ['A']));
    const twice = answer(once, questions[0], ['B']);
    expect(twice.answers[1]).toEqual({ selected: ['B'] });
    expect(twice.run?.selected[1]).toEqual(['B']);
  });

  test('answer with no run throws', () => {
    expect(() => answer(empty, questions[0], ['B'])).toThrow(Error);
  });

  test('toggleBookmark adds then removes', () => {
    const marked = toggleBookmark(freeze({ ...empty }), 3);
    expect(marked.bookmarks).toEqual([3]);
    expect(toggleBookmark(freeze(marked), 3).bookmarks).toEqual([]);
  });

  test('move clamps to 0…order.length', () => {
    const run = freeze(buildRun(questions, empty, plain));
    expect(move(run, 2).position).toBe(2);
    expect(move(run, -1).position).toBe(0);
    expect(move(run, 99).position).toBe(5);
    expect(run.position).toBe(0);
  });
});

describe('wrongSet and summarise', () => {
  test('wrong set follows the latest answer', () => {
    const wrong = answer(inRun(), questions[0], ['A']);
    expect(wrongSet(questions, wrong)).toEqual([1]);
    const right = answer(wrong, questions[0], ['B']);
    expect(wrongSet(questions, right)).toEqual([]);
    expect(wrongSet(questions, answer(right, questions[0], ['C']))).toEqual([1]);
  });

  test('a corrected key re-grades old answers; unknown numbers are ignored', () => {
    const progress = freeze<Progress>({
      ...empty,
      answers: { 4: { selected: ['B'] }, 1: { selected: ['A'] }, 99: { selected: ['A'] } },
    });
    expect(wrongSet(questions, progress)).toEqual([1, 4]);
    expect(wrongSet([q(1, ['A']), q(4, ['B'])], progress)).toEqual([]);
  });

  test('percent is over the whole run, so skipped questions count as not right', () => {
    let progress = inRun();
    progress = answer(progress, questions[0], ['B']);
    progress = answer(progress, questions[1], ['A', 'C']);
    progress = answer(progress, questions[2], ['A']);
    expect(summarise(questions, freeze(progress.run!))).toEqual({
      total: 5, answered: 3, right: 2, wrong: 1, percent: 40,
    });
  });

  test('percent is rounded', () => {
    const progress: Progress = { ...empty, bookmarks: [1, 2, 3] };
    let run = { ...empty, run: buildRun(questions, progress, { ...plain, selection: 'bookmarks' }) } as Progress;
    run = answer(answer(run, questions[0], ['B']), questions[2], ['D']);
    expect(summarise(questions, run.run!).percent).toBe(67);
  });

  test('empty run: percent 0', () => {
    const run = buildRun(questions, empty, { ...plain, selection: 'wrong' });
    expect(summarise(questions, run)).toEqual({ total: 0, answered: 0, right: 0, wrong: 0, percent: 0 });
  });
});
