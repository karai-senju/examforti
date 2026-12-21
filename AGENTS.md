# examforti

Practice site for the Fortinet NSE4_FGT_AD-7.6 exam, hosted on GitHub Pages from a public repo.

- **Question text and exhibits never enter git in plaintext.** They live in `private/` (gitignored) and ship only as the encrypted bundle. Any PR that adds plaintext questions, exhibits or the password is rejected.
- UI text is Indonesian; question text and explanations stay English.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues (karai-senju/examforti). See `docs/agents/issue-tracker.md`.

### Triage labels

The default five labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
