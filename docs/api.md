# Contract

There is no server. The contract is (1) the plaintext question data, (2) the bundle file format, and (3) the interfaces of the modules every ticket builds against. Types live in `src/data/types.ts`; this page and that file must agree. Decisions behind it: [ADR 0001](adr/0001-static-vanilla-typescript-vite.md), [ADR 0002](adr/0002-encrypted-bundle-format.md). Terms: [GLOSSARY.md](../GLOSSARY.md).

## Folder layout

```text
index.html                 entry page (lang="id")
src/
├── main.ts                boots the UI: fetch bundle → unlock screen → home
├── data/types.ts          question-data types (this contract)        ← exists
├── data/validate.ts       validateQuestions(): pure schema check
├── bundle/crypto.ts       encryptBundle() / decryptBundle(), browser + Node
├── engine/practice.ts     practice engine: pure, no DOM
├── progress/store.ts      progress in localStorage
└── ui/                    one file per screen, thin over engine + store
scripts/
├── validate.ts            node scripts/validate.ts [dir]
└── encrypt.ts             node scripts/encrypt.ts [dir] [out]
fixtures/                  made-up questions + exhibit, committed   ← exists
private/                   real questions + exhibits, gitignored, owner's checkout only
public/bundle.bin          the encrypted bundle, committed
tests/                     Vitest unit tests (*.test.ts); tests/e2e/ for the Playwright smoke
```

Only files marked "exists" are in the skeleton; each ticket creates its own.

## 1. Question data (plaintext)

Lives in `private/` and is **never committed**:

```text
private/
├── questions.json
└── exhibits/
    ├── q012-1.webp
    └── q012-2.webp
```

`questions.json` is a `QuestionFile`:

```json
{
  "exam": "NSE4_FGT_AD-7.6",
  "questions": [
    {
      "number": 12,
      "stem": "Refer to the exhibit.\nWhich two statements are true? (Choose two.)",
      "exhibits": ["q012-1.webp"],
      "options": [
        { "letter": "A", "text": "…" },
        { "letter": "B", "text": "…" },
        { "letter": "C", "text": "…" },
        { "letter": "D", "text": "…" }
      ],
      "pick": 2,
      "answer": ["A", "C"],
      "examtopics": ["A", "B"],
      "votes": [
        { "answer": ["A", "C"], "percent": 67 },
        { "answer": ["A", "B"], "percent": 33 }
      ],
      "explanation": "Two or three English sentences. Our key follows the community vote (AC), not the ExamTopics answer (AB), because …"
    }
  ]
}
```

| Field | Type | Rule |
|---|---|---|
| `exam` | string | `"NSE4_FGT_AD-7.6"` (fixture: anything) |
| `number` | integer | ExamTopics number, 1–84; unique; questions sorted by it |
| `stem` | string | English, as shown. Plain text, `\n` for line breaks (rendered `white-space: pre-wrap`, never as HTML). CLI output that is text in the video may stay in the stem |
| `exhibits` | string[] | file names in `exhibits/`, in display order (shown after the stem); `[]` when none |
| `options` | `{letter, text}[]` | letters `A`, `B`, `C`… consecutive from A, 2–6 options, text plain |
| `pick` | 1 \| 2 \| 3 | the **kind**: `1` = single, `2`/`3` = multi ("Choose two/three") |
| `answer` | Letter[] | **answer key**, our judgment; exactly `pick` letters, each an existing option, sorted |
| `examtopics` | Letter[] | the "Correct Answer" the video shows, sorted |
| `votes` | `{answer, percent}[]` \| `null` | community vote distribution as shown, highest first; `null` when the video shows none |
| `explanation` | string | 2–3 English sentences; says so when `answer` differs from `examtopics` or the top vote |

Exhibit files: `q<number, 3 digits>-<n>.<ext>`, ext `webp` (preferred), `png` or `jpg`. Crop at the sharpest frame; split a long scrolled exhibit into `-1`, `-2`… Every exhibit named in a question must exist, and every file in `exhibits/` must be named by some question.

Options are text only. If a question's options are images, stop and ask the architect for a contract change rather than inventing a field.

### Validation — `src/data/validate.ts`

```ts
validateQuestions(file: unknown, exhibitNames: string[], opts?: { count?: number }): string[]
```

Pure. Returns human-readable errors (`"#12: answer has 1 letter, pick is 2"`), `[]` when valid. Checks every rule in the table above; with `count`, also that numbers are exactly `1…count`.

`npm run validate` → `node scripts/validate.ts private` with `count: 84`; `npm run validate -- fixtures` checks the fixture (no count). Exit code 1 and one error per line on failure. CI runs the fixture form.

## 2. Bundle — `public/bundle.bin`

Binary, big-endian:

| Offset | Bytes | Content |
|---|---|---|
| 0 | 4 | magic `EXF1` (ASCII) |
| 4 | 4 | PBKDF2 iterations, uint32 (600 000 for the real bundle) |
| 8 | 16 | PBKDF2 salt, random |
| 24 | 12 | AES-GCM IV, random |
| 36 | rest | AES-256-GCM ciphertext with its 16-byte tag at the end |

Key: `PBKDF2(SHA-256, utf8(password), salt, iterations) → AES-GCM 256-bit`. Plaintext: `gzip(utf8(JSON.stringify(BundleData)))`, where `BundleData` is the `QuestionFile` plus

```json
{ "exhibits": { "q012-1.webp": "data:image/webp;base64,UklGR…" } }
```

so the UI sets `img.src = data.exhibits[name]` and no plaintext image is ever served.

### `src/bundle/crypto.ts`

```ts
encryptBundle(data: BundleData, password: string, opts?: { iterations?: number }): Promise<Uint8Array>
decryptBundle(bytes: Uint8Array, password: string): Promise<BundleData>
class WrongPasswordError extends Error   // GCM auth failed: wrong password or tampered file
class BundleFormatError extends Error    // bad magic or too short
```

Web Crypto (`globalThis.crypto.subtle`) and `CompressionStream`/`DecompressionStream` only, so it runs unchanged in the browser, in Node and in Vitest. Tests pass a low `iterations` (e.g. 1 000) to stay fast.

### `scripts/encrypt.ts`

```sh
EXAMFORTI_PASSWORD='…' npm run encrypt                      # private/ → public/bundle.bin
EXAMFORTI_PASSWORD=latihan npm run encrypt -- fixtures out.bin
```

Reads `<dir>/questions.json` and `<dir>/exhibits/*`, runs `validateQuestions` (aborts on any error), inlines exhibits as data URLs (mime from extension), writes the bundle. Missing `EXAMFORTI_PASSWORD` → exit 1. The password is only ever read from the environment, never from a file or argument. Changing the password = run it again with the new one and commit `public/bundle.bin`.

The fixture password is `latihan` (public on purpose: the fixture is made up).

## 3. Progress — `src/progress/store.ts`

One localStorage key, `examforti:v1`, holding JSON. **No question text** goes in it, only numbers and letters.

```ts
interface Answer { selected: Letter[]; correct: boolean }   // latest answer, original letters
interface Progress {
  v: 1;
  answers: Record<number, Answer>;   // by question number
  bookmarks: number[];
  run: Run | null;                   // in-progress run, for "Lanjutkan"
}

loadProgress(storage?: Storage): Progress   // missing, corrupt or other v → empty progress
saveProgress(p: Progress, storage?: Storage): void
resetProgress(storage?: Storage): Progress  // clears the key, returns empty progress
```

`storage` defaults to `localStorage`; tests pass a stub.

## 4. Practice engine — `src/engine/practice.ts`

Pure functions, no DOM, no storage, no `Math.random` (randomness comes from `seed`).

```ts
type Mode = 'all' | 'wrong' | 'bookmarks';

interface RunOptions {
  mode: Mode;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  seed: number;                      // UI passes Date.now(); tests pass a constant
}

interface Run {
  mode: Mode;
  order: number[];                   // question numbers in run order
  optionOrder: Record<number, Letter[]>; // per question, original letters in display order
  position: number;                  // index into order; === order.length when finished
  results: Record<number, boolean>;  // right/wrong within this run
}

interface ShownOption { label: Letter; letter: Letter; text: string } // label = shown letter, letter = original

buildRun(questions: Question[], progress: Progress, opts: RunOptions): Run
shownOptions(q: Question, run: Run): ShownOption[]
isCorrect(q: Question, selected: Letter[]): boolean          // original letters, order-free
answer(progress: Progress, q: Question, selected: Letter[]): Progress  // needs progress.run; sets answers[q.number] and run.results
toggleBookmark(progress: Progress, n: number): Progress
move(run: Run, to: number): Run                              // clamp to 0…order.length
wrongSet(progress: Progress): number[]                       // numbers whose latest answer is wrong, ascending
summarise(run: Run): { total: number; answered: number; right: number; wrong: number; percent: number }
```

Rules:

- `mode: 'wrong'` takes `wrongSet(progress)`; `'bookmarks'` takes `progress.bookmarks`; an empty selection gives a run with `order: []` (the UI says so in Indonesian).
- Selections are always in **original** letters; the UI maps a clicked label through `ShownOption.letter`. The key follows the option, not the letter.
- A question leaves the wrong set as soon as its latest answer is right, and enters it when its latest answer is wrong.
- Functions never mutate their input; they return new objects. The UI saves with `saveProgress` after each change.
- `percent` = `round(100 * right / answered)`, `0` when nothing answered.

## 5. UI

`main.ts` fetches `./bundle.bin` (relative, so it works under `/examforti/`), shows the unlock screen, and keeps the decrypted `BundleData` in memory only. `WrongPasswordError` and `BundleFormatError` → "Kata sandi salah. Coba lagi." Screens, wording, keyboard keys and motion come from `docs/design.md` (design step). UI strings Indonesian, question content English.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | dev server on 127.0.0.1 |
| `npm run build` | typecheck + build to `dist/` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests |
| `npm run validate [-- dir]` | data check (added by its ticket) |
| `npm run encrypt [-- dir out]` | build the bundle (added by its ticket) |
