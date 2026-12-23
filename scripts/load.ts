// Shared by validate.ts and encrypt.ts: read a question directory and check it (docs/api.md §1).
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { validateQuestions } from '../src/data/validate.ts';
import type { QuestionFile } from '../src/data/types.ts';

/** Prints one error per line and exits 1 when the data is unreadable or invalid. */
export function loadQuestions(dir = 'private'): { file: QuestionFile; exhibitNames: string[] } {
  let file: unknown;
  let exhibitNames: string[] = [];
  try {
    file = JSON.parse(readFileSync(join(dir, 'questions.json'), 'utf8'));
    exhibitNames = readdirSync(join(dir, 'exhibits')).sort();
  } catch (error) {
    // No exhibits/ folder is fine when no question names an exhibit.
    const { code, path } = error as NodeJS.ErrnoException;
    if (!(code === 'ENOENT' && path === join(dir, 'exhibits'))) fail([(error as Error).message]);
  }
  // All 84 are required only for the real directory, not for fixtures or partial transcriptions.
  const count = resolve(dir) === resolve('private') ? 84 : undefined;
  const errors = validateQuestions(file, exhibitNames, { count });
  if (errors.length) fail(errors);
  return { file: file as QuestionFile, exhibitNames };
}

export function fail(errors: string[]): never {
  console.error(errors.join('\n'));
  process.exit(1);
}
