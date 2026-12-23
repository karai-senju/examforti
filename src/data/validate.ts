// Schema check for the question data (docs/api.md §1). Pure; the input is untrusted.

const EXHIBIT_NAME = /^q(\d{3})-[1-9]\d*\.(webp|png|jpg)$/;
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
// ponytail: punctuation count, not a parser. "e.g. Flow" counts as a break, and a sentence starting
// lowercase or with a digit does not; reword the explanation, or use Intl.Segmenter if that bites.
const SENTENCE_END = /[.?!]["'”’)*]*(?=\s+["'“‘*A-Z]|\s*$)/g;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown) => typeof v === 'string' && v.trim() !== '';

/** Returns human-readable errors, [] when valid. With `count`, numbers must be exactly 1…count. */
export function validateQuestions(file: unknown, exhibitNames: string[], opts: { count?: number } = {}): string[] {
  if (!isObject(file)) return ['file: must be an object with "exam" and "questions"'];
  const errors: string[] = [];
  // A count means the real set (the default private dir); other dirs may name any exam.
  if (opts.count !== undefined && file.exam !== 'NSE4_FGT_AD-7.6') errors.push('exam: must be "NSE4_FGT_AD-7.6"');
  else if (!isText(file.exam)) errors.push('exam: must be a non-empty string');
  if (!Array.isArray(file.questions) || file.questions.length === 0) {
    errors.push('questions: must be a non-empty array');
    return errors;
  }

  const numbers: number[] = [];
  const named = new Set<string>();
  for (const [i, q] of file.questions.entries()) {
    if (!isObject(q)) {
      errors.push(`questions[${i}]: must be an object`);
      continue;
    }
    const n = q.number;
    const hasNumber = typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 84;
    const at = hasNumber ? `#${n}` : `questions[${i}]`;
    const err = (message: string) => errors.push(`${at}: ${message}`);

    if (!hasNumber) err('number must be an integer 1–84');
    else {
      const previous = numbers.at(-1);
      if (numbers.includes(n)) err('duplicate number');
      else if (previous !== undefined && n < previous) err('questions must be sorted by number');
      numbers.push(n);
    }
    if (!isText(q.stem)) err('stem must be a non-empty string');
    const sentences = typeof q.explanation === 'string' ? (q.explanation.match(SENTENCE_END)?.length ?? 0) : 0;
    if (sentences < 2 || sentences > 3) err(`explanation must be 2–3 sentences (got ${sentences})`);

    if (!Array.isArray(q.exhibits)) err('exhibits must be an array of file names');
    else {
      for (const name of q.exhibits) {
        const match = typeof name === 'string' ? EXHIBIT_NAME.exec(name) : null;
        if (!match || (hasNumber && Number(match[1]) !== n)) {
          err(`exhibit ${String(typeof name === 'string' ? name : typeof name)} must be named q<3-digit number>-<n>.webp|png|jpg`);
          continue;
        }
        if (named.has(match[0])) err(`exhibit ${match[0]} is named twice`);
        else if (!exhibitNames.includes(match[0])) err(`exhibit ${match[0]} is missing from exhibits/`);
        named.add(match[0]);
      }
    }

    const letters: string[] = [];
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6) err('needs 2–6 options');
    else {
      for (const [j, option] of q.options.entries()) {
        if (!isObject(option)) {
          err(`option ${LETTERS[j]} must be an object`);
          continue;
        }
        if (option.letter !== LETTERS[j]) err('option letters must be consecutive from A');
        else letters.push(LETTERS[j]);
        if (!isText(option.text)) err(`option ${LETTERS[j]} text must be a non-empty string`);
      }
    }

    // Existing option letters, strictly ascending (so also no repeats).
    const isLetterSet = (v: unknown): v is string[] =>
      Array.isArray(v) && v.every((l, j) => letters.includes(l) && (j === 0 || v[j - 1] < l));
    const letterRule = 'must be existing option letters, sorted, without repeats';

    const { pick, answer } = q;
    if (pick !== 1 && pick !== 2 && pick !== 3) err('pick must be 1, 2 or 3');
    if (!isLetterSet(answer)) err(`answer ${letterRule}`);
    if (Array.isArray(answer) && answer.length !== pick && typeof pick === 'number') {
      err(`answer has ${answer.length} letter${answer.length === 1 ? '' : 's'}, pick is ${pick}`);
    }
    if (!isLetterSet(q.examtopics) || q.examtopics.length === 0) err(`examtopics ${letterRule}, at least one`);

    if (q.votes !== null) {
      if (!Array.isArray(q.votes) || q.votes.length === 0) err('votes must be a non-empty array, or null');
      else {
        let previous = 100;
        for (const vote of q.votes) {
          if (!isObject(vote)) {
            err('each vote must be an object');
            continue;
          }
          if (!isLetterSet(vote.answer) || vote.answer.length === 0) err(`vote answer ${letterRule}`);
          const { percent } = vote;
          if (typeof percent !== 'number' || !(percent >= 0 && percent <= 100)) err('vote percent must be a number 0–100');
          else {
            if (percent > previous) err('votes must be highest first');
            previous = percent;
          }
        }
      }
    }
  }

  for (const name of exhibitNames) {
    if (!named.has(name)) errors.push(`exhibits/${name}: named by no question`);
  }

  const { count } = opts;
  if (count !== undefined && !(numbers.length === count && numbers.every((n) => n <= count) && new Set(numbers).size === count)) {
    errors.push(`questions: numbers must be exactly 1…${count} (got ${file.questions.length} questions)`);
  }
  return errors;
}
