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
      "explanation": "Two or three English sentences. Our key follows the community vote (inspection mode and SSL inspection), not the ExamTopics answer, because …"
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
| `examtopics` | Letter[] | the "Correct Answer" the video shows; sorted, each an existing option |
| `votes` | `{answer, percent}[]` \| `null` | community vote distribution as shown, highest first; each `answer` sorted, each letter an existing option; `null` when the video shows none |
| `explanation` | string | 2–3 English sentences; says so when `answer` differs from `examtopics` or the top vote. Names options by their content, **never by letter** (see below) |

Exhibit files: `q<number, 3 digits>-<n>.<ext>`, ext `webp` (preferred), `png` or `jpg`. Crop at the sharpest frame; split a long scrolled exhibit into `-1`, `-2`… Every exhibit named in a question must exist, and every file in `exhibits/` must be named by some question.

**Letters in content.** Option letters change on screen when options are shuffled, so an explanation (and any stem) refers to an option by its content, e.g. "the community vote picks *flow-based inspection*", never "picks B" or "(AC)". The UI always shows the answer key, the ExamTopics answer and the votes in **shown labels**, mapped from original letters through the run's `optionOrder`. The validator does not catch a stray letter; the transcriber and reviewer do.

Options are text only. If a question's options are images, stop and ask the architect for a contract change rather than inventing a field.

### Validation — `src/data/validate.ts`

```ts
validateQuestions(file: unknown, exhibitNames: string[], opts?: { count?: number }): string[]
```

Pure. Returns human-readable errors (`"#12: answer has 1 letter, pick is 2"`), `[]` when valid. Checks every rule in the table above (including that `answer`, `examtopics` and every `votes[].answer` use only existing option letters); with `count`, also that numbers are exactly `1…count`.

`npm run validate` → `node scripts/validate.ts private` with `count: 84`. `count: 84` is enforced **only for the default `private` dir**, in both `validate` and `encrypt`; any other dir (`fixtures`, `private/parts/<range>` for a partial transcription) validates without a count. Exit code 1 and one error per line on failure. CI runs the fixture form.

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
class BundleFormatError extends Error    // see the format rules below
```

`decryptBundle` checks the header **before** deriving a key, because the file is untrusted:

- shorter than **52 bytes** (36 header + 16 tag) → `BundleFormatError`
- magic is not `EXF1` → `BundleFormatError` (this is also what a 404 HTML page or the dev server's `index.html` fallback produces)
- iterations outside **1 000–10 000 000** → `BundleFormatError` (0 would throw a raw `OperationError`; a huge value would freeze the tab)
- AES-GCM decrypt fails → `WrongPasswordError`
- decrypt succeeds but gunzip or `JSON.parse` fails → `BundleFormatError`

No other error escapes `decryptBundle`. `encryptBundle` rejects iterations outside the same range.

Web Crypto (`globalThis.crypto.subtle`) and `CompressionStream`/`DecompressionStream` only, so it runs unchanged in the browser, in Node and in Vitest. Tests pass a low `iterations` (e.g. 1 000) to stay fast.

### `scripts/encrypt.ts`

```sh
EXAMFORTI_PASSWORD='…' npm run encrypt                      # private/ → public/bundle.bin
EXAMFORTI_PASSWORD=latihan npm run encrypt -- fixtures out.bin
```

Reads `<dir>/questions.json` and `<dir>/exhibits/*`, runs `validateQuestions` (aborts on any error), inlines exhibits as data URLs (mime from extension), writes the bundle. Only the default `private` dir may write `public/bundle.bin`: any other source needs an explicit `[out]` that is not that file, else exit 1. Missing `EXAMFORTI_PASSWORD` → exit 1. The password is only ever read from the environment, never from a file or argument. Changing the password = run it again with the new one and commit `public/bundle.bin`. Old bundles stay in git history and still open with the old password; see [ADR 0002](adr/0002-encrypted-bundle-format.md). Use a strong passphrase (4+ random words).

`public/bundle.bin` is the **real encrypted bundle**, so `npm run dev` / `preview` need the owner's passphrase. The fixture password is `latihan` (public on purpose: the fixture is made up), and the script refuses it (exit 1) when the source is the default `private` dir. For a local try-out with the fixture, write it elsewhere, which never touches `public/bundle.bin`:

```sh
EXAMFORTI_PASSWORD=latihan npm run encrypt -- fixtures /tmp/fixture.bin
```

The browser smoke test (`npm run e2e`) builds its own fixture bundle the same way and serves it instead of `public/bundle.bin`.

## 3. Progress — `src/progress/store.ts`

One localStorage key, `examforti:v1`, holding JSON. **No question text** goes in it, only numbers and letters.

Types `Progress`, `Answer`, `Run`, `RunSelection` and `RunOptions` live in `src/data/types.ts` (shared by the store and the engine):

```ts
interface Answer { selected: Letter[] }   // latest selection, original letters
interface Progress {
  v: 1;
  answers: Record<number, Answer>;   // by question number
  bookmarks: number[];
  run: Run | null;                   // in-progress run, for "Lanjutkan"
}
```

**Correctness is derived, not stored.** Progress keeps only what the learner selected; right/wrong is always `isCorrect(q, selected)` against the current answer key. When we correct a key and ship a new bundle, every old answer is re-graded on the next visit, and the wrong set follows. Answers for a question number that is no longer in the bundle are ignored.

```ts
loadProgress(storage?: Storage): Progress   // missing, corrupt or other v → empty progress
saveProgress(p: Progress, storage?: Storage): void
resetProgress(storage?: Storage): Progress  // clears the key, returns empty progress
```

`storage` defaults to `localStorage`; tests pass a stub.

**Stored-run guard.** The store doesn't know the questions, so the guard is a separate pure function in `store.ts`, called once after unlock:

```ts
dropStaleRun(p: Progress, questions: Question[]): Progress
```

It sets `run: null` when the stored run no longer matches the bundle: a number in `order` that isn't a question, or an `optionOrder` entry that isn't exactly that question's option letters (e.g. after a re-transcription). Answers and bookmarks are kept. The UI saves the result.

## 4. Practice engine — `src/engine/practice.ts`

Pure functions, no DOM, no storage, no `Math.random` (randomness comes from `seed`).

```ts
// from src/data/types.ts
type RunSelection = 'all' | 'wrong' | 'bookmarks';   // not a "mode": practice is the only mode
interface RunOptions { selection: RunSelection; shuffleQuestions: boolean; shuffleOptions: boolean; seed: number } // seed: UI Date.now(), tests a constant
interface Run {
  selection: RunSelection;
  order: number[];                       // question numbers in run order
  optionOrder: Record<number, Letter[]>; // per question, original letters in display order
  position: number;                      // index into order; === order.length when finished
  selected: Record<number, Letter[]>;    // latest selection per question within this run
}

// defined in practice.ts
interface ShownOption { label: Letter; letter: Letter; text: string } // label = shown label, letter = original

buildRun(questions: Question[], progress: Progress, opts: RunOptions): Run
shownOptions(q: Question, run: Run): ShownOption[]
toLabels(q: Question, run: Run, letters: Letter[]): Letter[]   // original letters → shown labels, sorted by label
isCorrect(q: Question, selected: Letter[]): boolean          // original letters, order-free
answer(progress: Progress, q: Question, selected: Letter[]): Progress  // sets answers[q.number] and run.selected[q.number]
toggleBookmark(progress: Progress, n: number): Progress
move(run: Run, to: number): Run                              // clamp to 0…order.length
wrongSet(questions: Question[], progress: Progress): number[] // numbers whose latest answer is wrong now, ascending
summarise(questions: Question[], run: Run): { total: number; answered: number; right: number; wrong: number; percent: number }
```

Rules:

- `selection: 'wrong'` takes `wrongSet(questions, progress)`; `'bookmarks'` takes `progress.bookmarks` (numbers not in `questions` dropped). Without `shuffleQuestions` every selection is **ascending by number**. An empty selection gives a run with `order: []` (the UI says so in Indonesian).
- Selections are always in **original** letters; the UI maps a clicked label through `ShownOption.letter`. The key follows the option, not the letter.
- Everything the UI shows in letters (answer key, ExamTopics answer, each vote's answer) goes through `toLabels`. Without option shuffle it returns the letters unchanged.
- `answer()` throws an `Error` when `progress.run` is `null`; the UI only calls it inside a run.
- Re-answering a question within a run is allowed: the latest selection wins, in both `run.selected` and `progress.answers`.
- A question leaves the wrong set as soon as its latest answer is right, and enters it when its latest answer is wrong.
- Functions never mutate their input; they return new objects. The UI saves with `saveProgress` after each change.
- `summarise` grades `run.selected` with `isCorrect`; `total` = `order.length`, `answered` counts questions with a selection, `wrong` = `answered - right`. `percent` = `round(100 * right / total)` (skipped questions count as not right, so skipping can't raise the score), `0` when `total` is 0.

## 5. UI

`main.ts` fetches `./bundle.bin` (relative, so it works under `/examforti/`), shows the unlock screen, and keeps the decrypted `BundleData` in memory only. Errors on the unlock screen:

| Cause | Message |
|---|---|
| `WrongPasswordError` | "Kata sandi salah. Coba lagi." |
| `fetch` rejects (offline), response not OK (e.g. 404), or `BundleFormatError` | "Data soal gagal dimuat. Muat ulang halaman." |

Option letters shown anywhere (options, answer key, ExamTopics answer, votes) are shown labels, never original letters (§1). Screens, wording, keyboard keys and motion come from `docs/design.md` (design step). UI strings Indonesian, question content English.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | dev server on 127.0.0.1 |
| `npm run build` | typecheck + build to `dist/` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests |
| `npm run validate [-- dir]` | data check (added by its ticket) |
| `npm run encrypt [-- dir out]` | build the bundle (added by its ticket) |
