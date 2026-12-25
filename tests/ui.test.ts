import { describe, expect, it } from 'vitest';
import { BundleFormatError, WrongPasswordError, decryptBundle } from '../src/bundle/crypto.ts';
import type { Progress, Question } from '../src/data/types.ts';
import { homeStats } from '../src/ui/home.ts';
import { fetchBundle, unlockMessage } from '../src/ui/unlock.ts';

const WRONG = 'Kata sandi salah. Coba lagi.';
const FAILED = 'Data soal gagal dimuat. Muat ulang halaman.';

describe('unlock', () => {
  it('says the password is wrong only for WrongPasswordError', () => {
    expect(unlockMessage(new WrongPasswordError())).toBe(WRONG);
    expect(unlockMessage(new BundleFormatError())).toBe(FAILED);
    expect(unlockMessage(new TypeError('offline'))).toBe(FAILED);
  });

  it('rejects a response that is not OK', async () => {
    await expect(fetchBundle(async () => new Response('nope', { status: 404 }))).rejects.toThrow();
  });

  it('reports a missing bundle answered with index.html as a load failure', async () => {
    const bytes = await fetchBundle(async () => new Response('<!doctype html><html lang="id"><body><main></main></body></html>'));
    const error = await decryptBundle(bytes, 'latihan').catch((e: unknown) => e);
    expect(unlockMessage(error)).toBe(FAILED);
  });
});

const q = (number: number): Question => ({
  number,
  stem: 's',
  exhibits: [],
  options: [{ letter: 'A', text: 'a' }, { letter: 'B', text: 'b' }],
  pick: 1,
  answer: ['A'],
  examtopics: ['A'],
  votes: null,
  explanation: 'One. Two.',
});
const questions = [q(1), q(2), q(3), q(4)];
const empty: Progress = { v: 1, answers: {}, bookmarks: [], run: null };
const run = (position: number) => ({ selection: 'all' as const, order: [3, 1], optionOrder: {}, position, selected: {} });

describe('home stats', () => {
  it('is all zero with nothing to continue on a first visit', () => {
    expect(homeStats(questions, empty)).toEqual({ total: 4, answered: 0, right: 0, wrong: 0, bookmarked: 0, percent: 0, continueAt: null });
  });

  it('counts only questions that are in the bundle', () => {
    const progress: Progress = {
      ...empty,
      answers: { 1: { selected: ['A'] }, 2: { selected: ['B'] }, 3: { selected: ['A'] }, 80: { selected: ['B'] } },
      bookmarks: [2, 80],
    };
    expect(homeStats(questions, progress)).toMatchObject({ answered: 3, right: 2, wrong: 1, bookmarked: 1, percent: 75 });
  });

  it('continues at the question the unfinished run stopped on', () => {
    expect(homeStats(questions, { ...empty, run: run(1) }).continueAt).toBe(1);
  });

  it('has nothing to continue once the run is finished', () => {
    expect(homeStats(questions, { ...empty, run: run(2) }).continueAt).toBeNull();
  });
});
