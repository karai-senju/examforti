# One encrypted binary bundle, gzip then AES-GCM, key from PBKDF2

The repo is public, so questions and exhibits ship as a single file, `public/bundle.bin`, that only the password opens. The plaintext is the question file with every exhibit inlined as a data URL, gzip-compressed (`CompressionStream`), then encrypted with AES-256-GCM under a key from PBKDF2-SHA-256 (600 000 iterations, random 16-byte salt, random 12-byte IV, all fresh on every encrypt). The same `src/bundle/crypto.ts` runs in the browser and in the Node encrypt script, because both have Web Crypto and `CompressionStream`; there is no crypto dependency.

## Considered options

- **Separate encrypted image files**: more requests, more files to keep in step, and file names leak which questions have exhibits. One file is simpler and the whole set is a few MB.
- **JSON envelope with base64 ciphertext**: easier to eyeball, but a multi-MB `atob` on a phone for no gain. A tiny fixed binary header does the job.
- **Compress after encrypting / rely on HTTP gzip**: ciphertext does not compress, so we compress first. The base64 inside the data URLs is what makes gzip worth it.

## Consequences

- A wrong password and a tampered ciphertext look the same (GCM auth failure): both are `WrongPasswordError`. A missing or malformed file is `BundleFormatError` and gets a different message ("Data soal gagal dimuat"), so a 404 never tells the learner their password is wrong.
- The iteration count lives in the header, so tests can encrypt with a low count and the browser still reads it; a future bump needs no format change.
- Changing the password means re-running the encrypt script with the new `EXAMFORTI_PASSWORD` and committing the new `bundle.bin`. The password never lives in a file in the repo.
- **Rotation does not protect old bundles.** Every earlier `bundle.bin` stays public in git history and still opens with the password it was made with. A leaked password exposes every bundle made with it, forever; rotating only protects bundles made afterwards. Rewriting history is out of scope.
- **The bundle can be brute-forced offline**, with no rate limit, for as long as it exists. 600 000 PBKDF2 rounds only slow each guess down, so `EXAMFORTI_PASSWORD` must be a strong passphrase (4+ random words), not a short word.
- The header is untrusted: `decryptBundle` rejects files under 52 bytes and iteration counts outside 1 000–10 000 000 as `BundleFormatError` before deriving a key.
- Nothing derived from the password is stored; every visit unlocks again (spec user story 3).
