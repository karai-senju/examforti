// The question-data contract. docs/api.md is the prose version; keep both in step.

export type Letter = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface Option {
  letter: Letter;
  text: string;
}

export interface Vote {
  answer: Letter[];
  percent: number;
}

export interface Question {
  number: number;
  stem: string;
  /** Exhibit file names, shown after the stem in this order. */
  exhibits: string[];
  options: Option[];
  /** 1 = single, 2 or 3 = multi ("Choose two/three"). */
  pick: 1 | 2 | 3;
  /** Our answer key, in original letters. Length equals pick. */
  answer: Letter[];
  examtopics: Letter[];
  /** Community vote distribution as shown, or null when the video shows none. */
  votes: Vote[] | null;
  explanation: string;
}

/** private/questions.json (plaintext, never in git). */
export interface QuestionFile {
  exam: string;
  questions: Question[];
}

/** What the bundle decrypts to: the question file plus every exhibit as a data URL. */
export interface BundleData extends QuestionFile {
  exhibits: Record<string, string>;
}

// Progress and runs (docs/api.md §3–§4). Only selections are stored; right/wrong is
// always computed with isCorrect(q, selected), so a corrected answer key re-grades old answers.

export interface Answer {
  /** Latest selection, original letters. */
  selected: Letter[];
}

/** Which questions a run takes. Not a "mode": practice is the only mode. */
export type RunSelection = 'all' | 'wrong' | 'bookmarks';

export interface RunOptions {
  selection: RunSelection;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  /** UI passes Date.now(); tests pass a constant. */
  seed: number;
}

export interface Run {
  selection: RunSelection;
  /** Question numbers in run order. */
  order: number[];
  /** Per question, original letters in display order. */
  optionOrder: Record<number, Letter[]>;
  /** Index into order; === order.length when finished. */
  position: number;
  /** Latest selection per question within this run, original letters. */
  selected: Record<number, Letter[]>;
}

/** localStorage key `examforti:v1`. Numbers and letters only, never question text. */
export interface Progress {
  v: 1;
  /** By question number. */
  answers: Record<number, Answer>;
  bookmarks: number[];
  /** In-progress run, for "Lanjutkan". */
  run: Run | null;
}
