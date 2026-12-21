# One encrypted binary bundle, gzip then AES-GCM, key from PBKDF2

The repo is public, so questions and exhibits ship as a single file, `public/bundle.bin`, that only the password opens. The plaintext is the question file with every exhibit inlined as a data URL, gzip-compressed (`CompressionStream`), then encrypted with AES-256-GCM under a key from PBKDF2-SHA-256 (600 000 iterations, random 16-byte salt, random 12-byte IV, all fresh on every encrypt). The same `src/bundle/crypto.ts` runs in the browser and in the Node encrypt script, because both have Web Crypto and `CompressionStream`; there is no crypto dependency.

## Considered options

- **Separate encrypted image files**: more requests, more files to keep in step, and file names leak which questions have exhibits. One file is simpler and the whole set is a few MB.
- **JSON envelope with base64 ciphertext**: easier to eyeball, but a multi-MB `atob` on a phone for no gain. A tiny fixed binary header does the job.
- **Compress after encrypting / rely on HTTP gzip**: ciphertext does not compress, so we compress first. The base64 inside the data URLs is what makes gzip worth it.

## Consequences

- A wrong password and a tampered file look the same (GCM auth failure); the UI shows one friendly message for both.
- The iteration count lives in the header, so tests can encrypt with a low count and the browser still reads it; a future bump needs no format change.
- Changing the password means re-running the encrypt script with the new `EXAMFORTI_PASSWORD` and committing the new `bundle.bin`. The password never lives in a file in the repo.
- Nothing derived from the password is stored; every visit unlocks again (spec user story 3).
