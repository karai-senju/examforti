import { expect, test } from 'vitest';
import fixture from '../fixtures/questions.json';
import type { QuestionFile } from '../src/data/types.ts';

test('fixture loads', () => {
  const data = fixture as QuestionFile;
  expect(data.questions.map((q) => q.number)).toEqual([1, 2, 3]);
});
