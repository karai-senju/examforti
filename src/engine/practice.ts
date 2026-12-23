// Practice engine (docs/api.md §4): pure, never mutates its input.
import type { Letter, Progress, Question, Run, RunOptions } from '../data/types.ts';

export interface ShownOption {
  /** Shown label in this run. */
  label: Letter;
  /** Original letter. */
  letter: Letter;
  text: string;
}

const LABELS: Letter[] = ['A', 'B', 'C', 'D', 'E', 'F'];

/** mulberry32: a small seeded PRNG returning [0, 1). */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates on a copy. */
function shuffle<T>(items: T[], next: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function buildRun(questions: Question[], progress: Progress, opts: RunOptions): Run {
  const byNumber = new Map(questions.map((q) => [q.number, q]));
  const picked =
    opts.selection === 'all' ? [...byNumber.keys()]
    : opts.selection === 'wrong' ? wrongSet(questions, progress)
    : [...new Set(progress.bookmarks)].filter((n) => byNumber.has(n));
  picked.sort((a, b) => a - b);

  const next = random(opts.seed);
  const order = opts.shuffleQuestions ? shuffle(picked, next) : picked;
  const optionOrder: Run['optionOrder'] = {};
  for (const n of order) {
    const letters = byNumber.get(n)!.options.map((o) => o.letter);
    optionOrder[n] = opts.shuffleOptions ? shuffle(letters, next) : letters;
  }
  return { selection: opts.selection, order, optionOrder, position: 0, selected: {} };
}

export function shownOptions(q: Question, run: Run): ShownOption[] {
  const letters = run.optionOrder[q.number] ?? q.options.map((o) => o.letter);
  return letters.map((letter, i) => ({
    label: LABELS[i],
    letter,
    text: q.options.find((o) => o.letter === letter)!.text,
  }));
}

export function toLabels(q: Question, run: Run, letters: Letter[]): Letter[] {
  return shownOptions(q, run).filter((o) => letters.includes(o.letter)).map((o) => o.label);
}

export function isCorrect(q: Question, selected: Letter[]): boolean {
  return selected.length === q.answer.length && q.answer.every((l) => selected.includes(l));
}

export function answer(progress: Progress, q: Question, selected: Letter[]): Progress {
  if (!progress.run) throw new Error('answer() needs a run');
  return {
    ...progress,
    answers: { ...progress.answers, [q.number]: { selected: [...selected] } },
    run: { ...progress.run, selected: { ...progress.run.selected, [q.number]: [...selected] } },
  };
}

export function toggleBookmark(progress: Progress, n: number): Progress {
  const { bookmarks } = progress;
  return {
    ...progress,
    bookmarks: bookmarks.includes(n) ? bookmarks.filter((b) => b !== n) : [...bookmarks, n],
  };
}

export function move(run: Run, to: number): Run {
  return { ...run, position: Math.max(0, Math.min(to, run.order.length)) };
}

export function wrongSet(questions: Question[], progress: Progress): number[] {
  return questions
    .filter((q) => {
      const latest = progress.answers[q.number];
      return latest && !isCorrect(q, latest.selected);
    })
    .map((q) => q.number)
    .sort((a, b) => a - b);
}

export function summarise(questions: Question[], run: Run) {
  let answered = 0;
  let right = 0;
  for (const q of questions) {
    const selected = run.selected[q.number];
    if (!selected || !run.order.includes(q.number)) continue;
    answered++;
    if (isCorrect(q, selected)) right++;
  }
  const total = run.order.length;
  const percent = total ? Math.round((100 * right) / total) : 0;
  return { total, answered, right, wrong: answered - right, percent };
}
