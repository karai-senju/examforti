import { describe, expect, test } from 'vitest';
import fixture from '../fixtures/questions.json';
import { validateQuestions } from '../src/data/validate.ts';

const names = ['q002-1.png'];
const good = () => structuredClone(fixture) as any;

// A count means the real set, which must also name the real exam.
const real = () => ({ ...good(), exam: 'NSE4_FGT_AD-7.6' });

test('the fixture is valid without a count, and with one under the real exam name', () => {
  expect(validateQuestions(good(), names)).toEqual([]);
  expect(validateQuestions(real(), names, { count: 3 })).toEqual([]);
});

test('with a count, exam must be NSE4_FGT_AD-7.6', () => {
  expect(validateQuestions(good(), names, { count: 3 })).toEqual(['exam: must be "NSE4_FGT_AD-7.6"']);
});

test.each([
  'One. Two.',
  'Is it? Yes! It is.',
  'FortiOS 7.6 does this, e.g. with one policy. "Flow" mode does not.',
  'It picks inspection mode. *SSL inspection* is also needed',
])('explanation of 2-3 sentences is accepted: %s', (explanation) => {
  const file = good();
  file.questions[0].explanation = explanation;
  if (!/[.?!]$/.test(explanation)) file.questions[0].explanation += '.';
  expect(validateQuestions(file, names)).toEqual([]);
});

test('messages name the question', () => {
  const file = good();
  file.questions[1].answer = ['A'];
  expect(validateQuestions(file, names)).toEqual(['#2: answer has 1 letter, pick is 2']);
});

describe('one broken rule gives an error', () => {
  // q is question #2: five options, pick 2, one exhibit, two votes.
  const cases: [string, (q: any, file: any) => void, RegExp][] = [
    ['exam not a string', (_q, f) => (f.exam = 7), /exam/],
    ['number not an integer', (q) => (q.number = 2.5), /number/],
    ['number above 84', (q) => (q.number = 85), /number/],
    ['number below 1', (q) => (q.number = 0), /number/],
    ['duplicate number', (q) => (q.number = 1), /duplicate/],
    ['not sorted by number', (_q, f) => f.questions.reverse(), /sorted/],
    ['empty stem', (q) => (q.stem = ''), /stem/],
    ['exhibits not an array', (q) => (q.exhibits = 'q002-1.png'), /exhibits/],
    ['bad exhibit name', (q) => (q.exhibits = ['q002-1.gif']), /q002-1\.gif/],
    ['exhibit named after another question', (q) => (q.exhibits = ['q003-1.png']), /q003-1\.png/],
    ['exhibit file missing', (q) => q.exhibits.push('q002-2.png'), /q002-2\.png.*missing/],
    ['exhibit named twice', (q) => q.exhibits.push('q002-1.png'), /twice/],
    ['one option only', (q) => (q.options.length = 1), /2.6 options/],
    ['seven options', (q) => q.options.push({ letter: 'F', text: 'x' }, { letter: 'G', text: 'y' }), /2.6 options/],
    ['letters not consecutive', (q) => (q.options[1].letter = 'C'), /consecutive/],
    ['empty option text', (q) => (q.options[0].text = ''), /text/],
    ['option not an object', (q) => (q.options[0] = null), /option/],
    ['pick 4', (q) => (q.pick = 4), /pick/],
    ['answer too long', (q) => (q.answer = ['A', 'B', 'C']), /answer has 3 letters/],
    ['answer not an option', (q) => (q.answer = ['A', 'F']), /answer/],
    ['answer unsorted', (q) => (q.answer = ['C', 'A']), /answer/],
    ['answer repeated', (q) => (q.answer = ['A', 'A']), /answer/],
    ['examtopics not an option', (q) => (q.examtopics = ['F']), /examtopics/],
    ['examtopics unsorted', (q) => (q.examtopics = ['B', 'A']), /examtopics/],
    ['examtopics missing', (q) => delete q.examtopics, /examtopics/],
    ['votes empty', (q) => (q.votes = []), /votes/],
    ['votes missing', (q) => delete q.votes, /votes/],
    ['vote not an object', (q) => (q.votes = [1]), /vote/],
    ['vote letter not an option', (q) => (q.votes[0].answer = ['F']), /vote/],
    ['vote answer unsorted', (q) => (q.votes[0].answer = ['C', 'A']), /vote/],
    ['vote percent not a number', (q) => (q.votes[0].percent = '70'), /percent/],
    ['votes not highest first', (q) => q.votes.reverse(), /highest first/],
    ['examtopics empty', (q) => (q.examtopics = []), /examtopics/],
    ['one-sentence explanation', (q) => (q.explanation = 'FortiOS 7.6 does this, e.g. with one policy.'), /2.3 sentences/],
    ['four-sentence explanation', (q) => (q.explanation = 'One. Two. Three. Four.'), /2.3 sentences/],
    ['empty explanation', (q) => (q.explanation = ' '), /explanation/],
  ];
  test.each(cases)('%s', (_name, breakIt, message) => {
    const file = good();
    breakIt(file.questions[1], file);
    expect(validateQuestions(file, names).join('\n')).toMatch(message);
  });
});

test('every exhibit file must be named by some question', () => {
  expect(validateQuestions(good(), [...names, 'q009-1.webp']).join()).toMatch(/q009-1\.webp.*no question/);
});

test('count requires numbers exactly 1…count', () => {
  expect(validateQuestions(good(), names, { count: 84 }).join()).toMatch(/84/);
  const gap = good();
  gap.questions[2].number = 4;
  gap.exam = 'NSE4_FGT_AD-7.6';
  expect(validateQuestions(gap, names)).toEqual([]);
  expect(validateQuestions(gap, names, { count: 3 }).join()).toMatch(/1…3/);
});

test.each([undefined, null, 5, 'x', [], {}, { exam: 'x' }, { exam: 'x', questions: {} }, { exam: 'x', questions: [null, 3, [], {}] }])(
  'unknown shape %j gives errors, not a throw',
  (input) => {
    expect(validateQuestions(input, []).length).toBeGreaterThan(0);
  },
);
