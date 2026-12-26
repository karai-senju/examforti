# Glossary

- **Question**: one exam item from the videos, numbered as on ExamTopics (#1–#84). Has a stem, options, maybe exhibits, an answer key and an explanation.
- **Stem**: the question text, in English, as shown in the video.
- **Option**: one lettered choice (A, B, C…). A question is *single* (pick one) or *multi* ("Choose two/three": pick exactly that many).
- **Exhibit**: an image the stem refers to (a screenshot, diagram or CLI output), cropped from the video.
- **Answer key**: the option letters we count as correct. Decided by us, weighing the ExamTopics answer and the community vote; not copied blindly from either.
- **ExamTopics answer** / **community vote**: what the video shows as "Correct Answer" and the "Community vote distribution". Kept as references beside the answer key.
- **Explanation**: 2–3 English sentences on why the answer key is right, noting when it differs from the ExamTopics answer or the community vote.
- **Practice**: the only mode. Answer a question, see right/wrong and the explanation at once, move on. No timer, no exam mode.
- **Progress**: the learner's latest answer per question, kept in the browser (localStorage) between visits.
- **Wrong set**: questions whose latest answer was wrong; "Ulangi yang salah" practises only these.
- **Bookmark**: a question the learner marked to come back to.
- **Shuffle**: randomised question order and option order (letters are re-labelled on screen; the key follows the option, not the letter).
- **Bundle**: all questions and exhibits as one AES-GCM encrypted file in the repo. The plaintext lives only in `private/`, never in git.
- **Unlock**: typing the password to decrypt the bundle. Asked on every visit; never remembered.
- **Pick**: how many options a question wants: 1 for single, 2 or 3 for multi. The data field that encodes the kind.
- **Run**: one practice pass over a **run selection** (all questions, the wrong set or the bookmarks) in a fixed order; ends with a summary. The in-progress run is kept in progress so "Lanjutkan" resumes it. A run selection is not a mode: practice is the only mode.
- **Shown label**: the letter an option has on screen in the current run. With option shuffle it differs from the option's original letter; the answer key, ExamTopics answer and community vote are stored in original letters and always displayed as shown labels.
- **Fixture**: made-up questions and exhibit in `fixtures/`, committed, for tests and CI. A bundle built from them (password `latihan`) is for local try-outs and the browser smoke test only; it is never `public/bundle.bin`. Never real exam content.
