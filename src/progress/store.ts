// Progress in localStorage (docs/api.md §3). What is stored is untrusted: check its shape on load.
import type { Progress, Question, Run } from '../data/types.ts';

const KEY = 'examforti:v1';

export const emptyProgress = (): Progress => ({ v: 1, answers: {}, bookmarks: [], run: null });

type Check = (x: unknown) => boolean;

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const isListOf = (item: Check): Check => (x) => Array.isArray(x) && x.every(item);
const isRecordOf = (item: Check): Check => (x) => isObject(x) && Object.values(x).every(item);

const isLetters = isListOf((x) => typeof x === 'string' && /^[A-F]$/.test(x));
const isNumbers = isListOf(Number.isInteger);
const isAnswers = isRecordOf((x) => isObject(x) && isLetters(x.selected));

function isRun(x: unknown): x is Run {
  return (
    isObject(x) &&
    ['all', 'wrong', 'bookmarks'].includes(x.selection as string) &&
    isNumbers(x.order) &&
    isRecordOf(isLetters)(x.optionOrder) &&
    Number.isInteger(x.position) &&
    (x.position as number) >= 0 &&
    (x.position as number) <= (x.order as number[]).length &&
    isRecordOf(isLetters)(x.selected)
  );
}

export function loadProgress(storage?: Storage): Progress {
  try {
    // Inside try: merely reading `localStorage` throws when the browser blocks storage.
    const p: unknown = JSON.parse((storage ?? localStorage).getItem(KEY) ?? 'null');
    if (!isObject(p) || p.v !== 1 || !isAnswers(p.answers) || !isNumbers(p.bookmarks)) {
      return emptyProgress();
    }
    return { ...(p as unknown as Progress), run: isRun(p.run) ? p.run : null };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: Progress, storage: Storage = localStorage): void {
  storage.setItem(KEY, JSON.stringify(p));
}

export function resetProgress(storage: Storage = localStorage): Progress {
  storage.removeItem(KEY);
  return emptyProgress();
}

export function dropStaleRun(p: Progress, questions: Question[]): Progress {
  const { run } = p;
  if (!run) return p;
  const letters = new Map(questions.map((q) => [q.number, q.options.map((o) => o.letter).sort().join()]));
  const matches =
    run.order.every((n) => letters.has(n) && run.optionOrder[n]) &&
    Object.entries(run.optionOrder).every(([n, order]) => [...order].sort().join() === letters.get(Number(n)));
  return matches ? p : { ...p, run: null };
}
