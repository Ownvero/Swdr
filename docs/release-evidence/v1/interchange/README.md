# Interchange checks on 14 December 2026

The [results](results.json) identify each source snapshot and web ZIP by digest. The 46 local tests passed at both commits. The tests cover embedded PDF text and geometry, FDX revisions, DOCX emphasis, archive consistency, encrypted recovery and the three unchanged PDF byte comparisons.

| Check | Evidence and limits |
| --- | --- |
| PDF | A fresh Chromium profile cached the web application from a loopback server. After shutdown, an uncached request failed. A reload and dynamic import of the PDF module succeeded. Both offline PDF hashes match the source exports. Poppler 25.03.0 confirmed a searchable embedded TrueType face and extracted the sample text. |
| Print layout | Visual review of the two-page Letter and A4 renders covered a title page, extended Latin, Greek, Cyrillic, scene numbers, emphasis, blue revisions and dual dialogue. The reviewed renders match the final PNG hashes. Physical printers, complex shaping and CJK remain unverified. Unsupported glyphs stop export. |
| Interchange | All 11 FDX and nine Fountain files matched the pinned OpenDraft Git blob IDs. The test compared retained bytes and supported fields after SWDR export and reimport. It checked 21 FDX scene numbers, four dual-dialogue blocks and mixed revision boundaries. A native Final Draft round trip remains open. |
| Encrypted backup | Two seasons and 24 episodes with four random 5 MiB attachments restored to an equal project. Cancelling a separate restore raised an abort error. Random data changes the sealed size on every run. |

## Repeat locally

Use the matching source snapshot, locked dependencies, Playwright Chromium and Poppler. Copy [verify-pdf.mjs](verify-pdf.mjs) into this relative path when testing a snapshot that predates the evidence. Set `WEB_ZIP` to the trusted local web ZIP. Set `GOLDENS` to an authorised local copy of `frontend/src/utils/__snapshots__/exportGolden` in [OpenDraft at the pinned revision](https://github.com/Proteus-Technologies-Private-Limited/OpenDraft/tree/6e96f2879dcc7dc655db35b6ef9825194016ceb7/frontend/src/utils/__snapshots__/exportGolden). Run from the project root in Bash.

```bash
node --import tsx --test --test-concurrency=1 --test-reporter=tap tests/archive-integrity.test.ts tests/encrypted-backup.test.ts tests/{docx-style,fdx-revisions,pdf-unicode,print-golden,pdf-import,interchange}.test.ts src/interchange/*.test.ts
node --import tsx tests/support/large-backup.ts
node --import tsx tests/support/interchange-corpus.ts "$GOLDENS"
node --import tsx docs/release-evidence/v1/interchange/verify-pdf.mjs "$WEB_ZIP"
```

Inspect both page sizes under `.swdr/interchange/`. The offline check exercises the cached module directly. Desktop download handling and physical printing require separate acceptance.
