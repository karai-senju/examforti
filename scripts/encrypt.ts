// EXAMFORTI_PASSWORD=… node scripts/encrypt.ts [dir] [out]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { encryptBundle } from '../src/bundle/crypto.ts';
import { fail, loadQuestions } from './load.ts';

const MIME: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };

const [dir = 'private', out = 'public/bundle.bin'] = process.argv.slice(2);
// Only from the environment: never an argument or a file.
const password = process.env.EXAMFORTI_PASSWORD;
if (!password) fail(['EXAMFORTI_PASSWORD is not set']);
// The fixture password is public, so it must never lock the real questions.
if (password === 'latihan' && resolve(dir) === resolve('private'))
  fail(['EXAMFORTI_PASSWORD "latihan" is the public fixture password; use your own passphrase for private/']);
// Only the real questions may become the committed bundle; an omitted [out] lands here too.
if (resolve(dir) !== resolve('private') && resolve(out) === resolve('public/bundle.bin'))
  fail([`only private/ may be written to public/bundle.bin; give another output path for ${dir}`]);

const { file, exhibitNames } = loadQuestions(dir);
const exhibits = Object.fromEntries(
  exhibitNames.map((name) => [name, `data:${MIME[extname(name)]};base64,${readFileSync(join(dir, 'exhibits', name), 'base64')}`]),
);
const bytes = await encryptBundle({ ...file, exhibits }, password);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, bytes);
console.log(`Wrote ${out}: ${file.questions.length} questions, ${exhibitNames.length} exhibits, ${bytes.length} bytes`);
