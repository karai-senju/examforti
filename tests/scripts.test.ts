import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { decryptBundle } from '../src/bundle/crypto.ts';
import fixture from '../fixtures/questions.json';

const fixtures = resolve('fixtures');
let tmp: string;
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'examforti-'));
  cpSync(fixtures, join(tmp, 'private'), { recursive: true }); // a "default dir" without real content
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

function run(script: 'validate' | 'encrypt', args: string[], password?: string) {
  const env = { ...process.env };
  delete env.EXAMFORTI_PASSWORD;
  if (password !== undefined) env.EXAMFORTI_PASSWORD = password;
  return spawnSync(process.execPath, [resolve(`scripts/${script}.ts`), ...args], { cwd: tmp, env, encoding: 'utf8' });
}

test('validate passes the fixtures, without a count', () => {
  expect(run('validate', [fixtures]).status).toBe(0);
});

test('validate and encrypt require 84 questions for the default private dir only', () => {
  for (const result of [run('validate', []), run('validate', ['private']), run('encrypt', [], 'not-the-fixture-password')]) {
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/1…84/);
  }
  expect(existsSync(join(tmp, 'public/bundle.bin'))).toBe(false);
});

test.each([[], ['private'], ['./private']])('encrypt refuses the fixture password for the private dir %j', (...args) => {
  const result = run('encrypt', args, 'latihan');
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/latihan/);
  expect(existsSync(join(tmp, 'public/bundle.bin'))).toBe(false);
});

test.each([[fixtures], [fixtures, 'public/bundle.bin'], [fixtures, './public/bundle.bin']])(
  'encrypt never writes public/bundle.bin from another dir %#',
  (...args) => {
    const result = run('encrypt', args, 'not-the-fixture-password');
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/public\/bundle\.bin/);
    expect(existsSync(join(tmp, 'public/bundle.bin'))).toBe(false);
  },
);

test('one error per line, exit 1', () => {
  const dir = join(tmp, 'broken');
  cpSync(fixtures, dir, { recursive: true });
  writeFileSync(join(dir, 'exhibits/q009-1.png'), 'x');
  writeFileSync(join(dir, 'questions.json'), JSON.stringify({ ...fixture, exam: 1 }));
  const result = run('validate', [dir]);
  expect(result.status).toBe(1);
  expect(result.stderr.trim().split('\n')).toHaveLength(2);
  expect(run('encrypt', [dir, 'broken.bin'], 'latihan').status).toBe(1);
  expect(existsSync(join(tmp, 'broken.bin'))).toBe(false);
});

test('a missing directory is a message and exit 1, not a stack trace', () => {
  const result = run('validate', ['nowhere']);
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/questions\.json/);
  expect(result.stderr).not.toMatch(/\n\s+at /);
});

test.each([undefined, ''])('encrypt without EXAMFORTI_PASSWORD (%j) exits 1', (password) => {
  const result = run('encrypt', [fixtures, 'none.bin'], password);
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/EXAMFORTI_PASSWORD/);
  expect(existsSync(join(tmp, 'none.bin'))).toBe(false);
});

test('encrypt writes a bundle with exhibits inlined as data URLs', async () => {
  expect(run('encrypt', [fixtures, 'out/bundle.bin'], 'latihan').status).toBe(0);
  const data = await decryptBundle(readFileSync(join(tmp, 'out/bundle.bin')), 'latihan');
  const png = readFileSync(join(fixtures, 'exhibits/q002-1.png')).toString('base64');
  expect(data).toEqual({ ...fixture, exhibits: { 'q002-1.png': `data:image/png;base64,${png}` } });
});
