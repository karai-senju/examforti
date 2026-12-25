import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, expect, test } from 'vitest';

const guard = resolve('scripts/guard.sh');
const repos: string[] = [];
afterEach(() => repos.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

// A temporary repo that passes the guard, plus the given files, all staged.
function run(files: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'examforti-guard-'));
  repos.push(dir);
  const all = {
    'public/bundle.bin': 'EXF1 rest of the bundle',
    'fixtures/questions.json': '{}',
    'fixtures/exhibits/q002-1.png': 'x',
    'design/shots/home.png': 'x',
    ...files,
  };
  for (const [path, content] of Object.entries(all)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  for (const args of [['init', '-q'], ['add', '-f', '.']]) spawnSync('git', args, { cwd: dir });
  return spawnSync('bash', [guard], { cwd: dir, encoding: 'utf8' });
}

test('passes a repo with only the bundle, fixtures and design images', () => {
  const result = run();
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
});

test.each([
  ['a tracked file in private/', 'private/notes.txt', /private\//],
  ['a nested, differently cased private folder', 'src/Private/notes.txt', /private\//],
  ['a PDF outside fixtures/ and design/', 'docs/soal.pdf', /image/],
  ['an image outside fixtures/ and design/', 'src/q012-1.webp', /image/],
  ['an image with an upper-case extension and an odd name', '-a b\n$(x).PNG', /image/],
  ['an image in a nested folder merely named fixtures', 'src/fixtures/a.jpg', /image/],
  ['a questions.json outside fixtures/', 'questions.json', /questions\.json/],
  ['a nested questions.json', 'public/data/questions.json', /questions\.json/],
])('fails on %s', (_, path, message) => {
  const result = run({ [path]: 'x' });
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(message);
});

test.each([
  ['is plaintext', '{"exam":"x"}'],
  ['is empty', ''],
])('fails when public/bundle.bin %s', (_, content) => {
  const result = run({ 'public/bundle.bin': content });
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/EXF1/);
});

test('fails when public/bundle.bin is missing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'examforti-guard-'));
  repos.push(dir);
  spawnSync('git', ['init', '-q'], { cwd: dir });
  const result = spawnSync('bash', [guard], { cwd: dir, encoding: 'utf8' });
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/EXF1/);
});
