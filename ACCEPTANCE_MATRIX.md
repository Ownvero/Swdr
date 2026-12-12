# SWDR acceptance matrix

## Studio candidate · 12 December 2026

The [audited starting point](https://github.com/kierantrestain/Swdr/commit/df41684568cb0081b2b9d9b3220acca30f30188b) and the integration used Linux x64 with four CPU quota and 16 GiB. Node 24.22.3, npm 11.19.1, Playwright 1.60.0 and embedded PostgreSQL 18.6.0-beta.19 used disposable projects, profiles and databases. Results below are local. The previous candidate’s deployed smoke, security scans and paid-service status are historical evidence.

| Gate | Scope and outcome |
| --- | --- |
| Recovery | Baseline lock install and **150/150** tests with PostgreSQL. The original Chromium 148 run completed **53/55**. Clipboard permission was denied and the long-script proxy exceeded 50 ms under trace. The account workflow passed on Chromium 156. See [timing controls](PERFORMANCE_REPORT.md). |
| Seven historical browser failures | Reproduced all seven. Corrected the reload, stopped-server, Secure-cookie and mock-routing fixtures and reran them successfully against unchanged baseline binaries. [Root causes](docs/browser-recovery.md) |
| Build and local tests | Typecheck, ESLint, production build and **190/190** tests with real PostgreSQL passed with no skips. The complete local suite passed again on the package source in 28.35 seconds. Expanded membership and refused-save coverage also passed the 10-test PostgreSQL group. [Results](docs/release-evidence/studio/local.json) |
| Functional browsers | **191/192** on `ec3c151`. Chromium 148.0.7778.96 and Firefox 150.0.2 each passed 64/64. WebKit 26.4 passed 63/64. The navigation tour reached its 60-second test limit on the Import step. That WebKit journey passed twice with one worker in 25.6 and 23.8 seconds, using the original timeout. [Individual results](docs/release-evidence/studio/browsers.json) |
| Final AV change | `6bd8f70` changes one product CSS declaration to restore cue contrast, adds a regression test and removes an unused fixture parameter. Light and dark contrast plus the existing retiming journey passed in all engines, **9/9**. The build used for these checks matches the packaged assets, worker and HTML. The full matrix was run before the CSS correction. |
| Screenplay | Browser cases cover 0–9, remapping, undo, selection, composition guards, styles, revision and alternate text, offline journal, crash recovery, conflicts and editor controls. [Standalone Linux trial](docs/release-evidence/studio/installed.json) used automated input. Mac and Windows physical keys, browser reservations, assistive input, keyboard layouts and native print remain open. |
| Story accuracy | [Night shift](tests/story-accuracy.test.ts) found 4/4 speakers, 3/3 shared pairs, 7/7 valid sources, one flashback and 5/5 expected reveal prefixes. No emotional label was assigned. [Mirror Lake](tests/story-records.test.ts) checks possession, chronology, age, causes, knowledge, reviewed exceptions and omission of hidden evidence. These are small synthetic tests. Accuracy on unseen manuscripts remains unmeasured. |
| Series and production | 24-episode series, multi-act film, stage, documentary, Creator, AV, portraits, casting, timeline, linked beats, stale breakdowns and issued material exercised in code or browser tests. [100-character analysis](docs/network-benchmark.md) is a model benchmark. It excludes screen rendering. |
| Design | Astryx Doctor 0.7.16 on dist passed 22, warned 0 and failed 0. The additional source scan passed 22 with one warning covering 1,990 items. 28 axe samples reported no matching violations after fixes. 48 width checks returned zero document overflow. [Visual review](docs/release-evidence/studio/README.md). Manual device and screen-reader acceptance remains open. |
| Persistence and interchange | Native, legacy and encrypted archives, wrong password, damaged file, offline reload and restoration tested. Six external FDX and Fountain inputs retained source bytes. Three FDX metadata losses now warn. [Details](docs/research/studio-workflows.md). Native vendor validation and Unicode PDF are incomplete. |
| Collaboration and providers | Local HTTPS accounts, scoped writes, revoked permissions, two writers, offline reopening and reconnect passed. The AI provider stream was simulated. Live AI, Stripe, hosted PostgreSQL and delivery require isolated, authorised service tests. |
| Performance | See [measurements and missed target](PERFORMANCE_REPORT.md). This candidate cannot claim sub-16.7 ms typing on the tested host. |
| Release | Review packages only. No deployment or commercial approval. [Remaining gates](RELEASE_STATUS.md) |

### Repeat locally

Use an isolated checkout, browser dependencies and OpenSSL. Leave `SWDR_TEST_DATABASE_URL` unset. The [browser recovery guide](docs/browser-recovery.md#reproduce) explains the local runtime libraries. Run performance separately with tracing off.

```sh
npm ci
npm run typecheck
npm run lint
npm run build
node --import tsx tests/support/team-postgres.ts node --import tsx --test --test-concurrency=2 tests/*.test.ts server/*.test.ts src/interchange/*.test.ts
npx playwright install chromium firefox webkit
SWDR_BROWSER_MATRIX=1 npx playwright test --grep-invert 'completed-frame proxy' --trace off --workers=1
npx astryx doctor --built dist
npx astryx doctor --built .
npm run package:release
```

The integrated sweep used three workers. Prefer one to reduce contention. The current tree includes two additional contrast tests per engine. A complete new sweep therefore schedules 198 functional cases. Some disposable database workers printed synchronous shutdown notices. An isolated co-writing run also printed a pool warning. No browser errors were ignored and no production database was used.

## Historical rc.1 evidence · 11 December 2026

Release source under test is `670cdfced0a364c83de4786b156dc3e58de77775`. The Linux x64 executor ran Node 24.22.3, npm 11.19.1, embedded PostgreSQL 18.6.0-beta.19 and a two-CPU quota. Browser runs used synthetic demo projects, test accounts and disposable databases.

| Gate | Status and result |
| --- | --- |
| Clean install | Verified for the release lock. `npm ci --no-fund --no-audit` installed 319 packages in the integration checkout. Final polish reused that installation with the identical lock. npm reported the existing ESLint 9 deprecation and install-script policy notices. |
| Typecheck, lint and production build | Verified at release SHA. `npm run typecheck && npm run lint && npm run build` passed. Vite warned about a 1,640.80 kB entry module (536.18 kB gzip). |
| Full unit and PostgreSQL | Verified at the release SHA. 150 passed, 0 failed, 0 skipped. Uses a disposable real PostgreSQL cluster with a separate fresh database for the concurrent migration test. |
| Native ESM | Verified in the full test run. Each of team, MCP and Stripe webhook compiled as native ESM and returned the expected HTTP method response. |
| Chromium, Firefox, WebKit | Full Chromium verified. 55 passed, 0 failed, 0 skipped, 0 flaky in 5.3 minutes on the release SHA. Selected matrix partial. Firefox 150.0.2 passed 13/15 and WebKit 26.4 passed 10/15. The 30-case run took 4.8 minutes, with 23 passes, 7 failures, zero skips and zero flakes. [Exact browser results](docs/release-evidence/browser.json) |
| Story, documentary and production | Partial. Synthetic 24-episode story and factual journeys, exact source links, immutable call sheets and archive export run in browser and module tests. Genuine manuscripts and end-to-end hosted collaborators require stronger verification. |
| Source and production design | Partial. Pinned Astryx Doctor built check passed 22 with no failures or warnings. The source-plus-output check had 22 passes and one warning encompassing 1,986 purity findings. |
| Responsive and accessibility | Partial. Light/dark app tours and viewport sweeps covered desktop, laptop, tablet and mobile. Axe 4.11.1 reported zero automatic WCAG A/AA violations and no horizontal overflow on six release samples covering desktop writer and desktop/phone Creator in both appearances. The manuscript scroll region was focusable in both. Those results leave manual and screen-reader verification open. [Accessibility samples](docs/release-evidence/accessibility.json) |
| Long script | Verified on the release SHA in Chromium. The first-run median p95 on 175 pages was 32.20 ms against a 50 ms target. Raw evidence is in [Performance report](PERFORMANCE_REPORT.md). |
| Format and archives | Partial. SWDR synthetic fixtures, official Fade In templates and OpenDraft golden exports exercised actual import and round-trip paths. Vendor-native sample coverage and Unicode PDF remain scoped in [Interchange](docs/interchange.md). |
| Security | Verified scoped audit outcomes. Full and production npm advisory counts were zero on the patched lock. Gitleaks 8.30.1 scanned 161 commits in fetched/local history and returned zero detections. See [Security report](SECURITY_REPORT.md) for residual risks. |
| Preview and live integrations | Partial. Dedicated authenticated Vercel Preview returned 12 expected status, header and content checks at the release SHA. Its database provisioning was refused by the Vercel-managed Neon organization. Live team, Stripe and authorized AI connectors require isolated services or provider credentials. |
| Production release | Blocked. Owner/legal clearance, hosted verification and unresolved quality/fidelity requirements gate the production release. |

## Reproduce local gates

```sh
npm ci --no-fund --no-audit
npm run typecheck
npm run lint
npm run build
node --import tsx tests/support/team-postgres.ts node --import tsx --test --test-concurrency=2 tests/*.test.ts server/*.test.ts src/interchange/*.test.ts
npm exec astryx -- doctor --built dist --json
npm exec astryx -- doctor --built . --json
npm audit --json
npm audit --omit=dev --json
gitleaks git --redact=100 --log-opts='--all --full-history' .
SWDR_CHROMIUM=/usr/bin/chromium npm run test:browser -- --fail-on-flaky-tests
SWDR_BROWSER_MATRIX=1 npm run test:browser -- --project=firefox --project=webkit --workers=1 --fail-on-flaky-tests \
  --grep='the AI partner streams|creates, formats, saves|writes a scene with SmartType|recovers a pending offline|conflicting draft|stranded text|restores a project archive|reopens a saved screenplay|builds production from|resolves a cast clash|maps every character|keeps the explicit reveal cutoff|owner signs up|two writers see|team sign-out preserves'
```

The browser matrix uses one worker. Install Playwright's pinned browser engines and platform libraries where possible. The release Chromium environment used a packaged executable at `/usr/bin/chromium`. Firefox and WebKit used the Playwright binaries. Run the typing benchmark in a foreground browser environment without competing build jobs.

### Alternate engine failures and diagnostics

- In Firefox, the retained spoiler cutoff hid the later line after reload. The final app Back action reopened Overview instead of Story. The existing offline spec raised `NS_ERROR_OFFLINE` with both request interception and offline simulation enabled. A separate native-only Firefox run confirmed that an uncached network request was rejected and the same script scene reopened after offline reload.
- WebKit 26.4 reported an internal error on offline reload in both the matrix and a native-only follow-up. The matrix's AI, account and live-writing cases used an HTTP loopback fixture. Session establishment required a Secure cookie that WebKit did not attach to later HTTP requests. Local HTTPS follow-ups passed the AI and scoped-account journeys with Secure cookies retained and disposable PostgreSQL. The first HTTPS live-writing diagnostic retained both writers' text and reported one access-control page error. The unchanged rerun passed all assertions, so that result remains intermittent.
- The WebKit sign-out mock reached the static server after service worker activation. The same sign-out assertions passed in a follow-up that disabled the service worker for that mock-only fixture.
- These diagnostics leave the original matrix failures in the recorded results. The Linux WebKit run used isolated graphics libraries, with Playwright's host dependency preflight disabled after runtime launch verification.

## Build evidence

| Local release build artifact | SHA-256 |
| --- | --- |
| `dist/index.html` | `57405e9a831930ce40a4dd046f4fa227dbfd980ee5c46b469f003205ff123425` |
| `dist/about.html` | `6606744b737f4ab149a64c13884d4ece1031567a7391ac9f554ee74ae30455cd` |
| `dist/THIRD_PARTY_NOTICES.md` | `37574754bb5e1d516a711e2c631a58f0a4f3c8b6f2a8c2491ad8ee1c00fabf41` |

The build copied 54 individual licence and notice files. Production package and asset legal review is separate from successful inclusion.
