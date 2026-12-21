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
  pick: number;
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
