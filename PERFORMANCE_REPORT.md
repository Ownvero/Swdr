# SWDR performance release report

## Studio candidate · 12 December 2026

**The requested p95 under 16.7 ms remains open.** Both the original app and the studio candidate were served as local Vite production builds, using the same candidate test harness against each. Traces were off. Other SWDR builds, browser jobs and database tests were stopped for this sequence. The measurements describe the Linux executor. Physical workstation testing remains open.

| Version and raw samples | Pages | First frame | Post-input task | Second frame proxy | Three second-frame p95s |
| --- | ---: | ---: | ---: | ---: | --- |
| [df41684](docs/release-evidence/studio/typing-baseline.json) | 175 | 25.4 | 32.3 | **34.4** | 31.7, 34.4, 35.6 |
| [rc.2](docs/release-evidence/studio/typing-175.json) | 175 | 27.0 | 33.2 | **32.2** | 32.2, 34.4, 32.1 |
| [rc.2 · first attempt](docs/release-evidence/studio/typing-285.json) | 285 | 49.1 | 56.6 | **56.3** | 56.3, 49.9, 64.0 |
| [rc.2 · retry](docs/release-evidence/studio/typing-285-retry.json) | 285 | 40.3 | 46.5 | **46.2** | 42.5, 50.2, 46.2 |

All times are milliseconds. At 175 pages the second-frame result fell 2.2 ms (6.4%). The first-frame and message-task measurements were 1.6 and 0.9 ms slower respectively. The results do not establish an overall speedup. The 285-page case failed the 50 ms proxy limit and passed on its one allowed retry. It is flaky. The benchmark records trusted keydown timestamps on a live ProseMirror paragraph, discards 16 warmups, types 64 characters in each of three separate paragraphs and verifies the committed text. Each column reports the median of the per-run nearest-rank p95s over 192 measured inputs. Chromium 156.0.8078.79, Linux x64, Intel Xeon Platinum 8573C, four CPU quota, 16 GiB, 1440 × 900, Node 24.22.3. The JSON records logical CPU count and host load separately.

- **First frame** measures time until the first animation callback after input. It includes queueing and may precede paint.
- **Post-input task** uses a MessageChannel posted during the input event. This includes scheduling and other work before the task runs. It cannot isolate the cost of the editor’s JavaScript.
- **Second frame** preserves the original release proxy and its existing 50 ms assertion. At 60 Hz another scheduled frame alone can cost about 16.7 ms. None of these metrics measures physical pixels appearing on a display. The more ambitious goal is reported separately.

### Interpretation and earlier runs

The original 55-case Chromium 148 sweep used trace capture and concurrent work. The 175-page case exceeded its old budget, recording 74.2 ms on retry. A traced Chromium 156 repeat on the original app measured 69.5 and 53.7 ms. An earlier untraced development comparison yielded 36.5 ms on the release and 35.7 ms on a studio checkpoint at 175 pages, then 45.6 ms for 285 pages. These earlier runs are outside the table. Treat small movements as inconclusive on this host.

The editor maps decorations for safe inline transactions and keeps structural refreshes for changes that need them. [Layout equivalence test](tests/writing-decoration.test.ts). A cold, indexed [100-person relationship query](docs/network-benchmark.md) fell from 402.41 ms to 156.75 ms, a **61.0% reduction** in the paired shared-load measurement across 24 episodes and 4,950 pairs. There were zero caption-bound intersections in the tested 100-role model. That benchmark excludes DOM painting and portrait work. Cold analysis can still stall entry into Story. The production index module rose from 1,640.80 to 1,698.40 kB, 536.18 to 559.38 kB gzip, and triggers Vite’s size warning. Loading cost, high-rate typing, large hosted projects and hardware input-to-paint need further profiling.

### Repeat

With a production build already served on loopback, use the same version of Chromium for each run. Point the URL at the release archive for the control, using the candidate’s [harness](tests/migration.spec.ts) for all three measurements. Preserve failures and report retries separately.

```sh
export SWDR_BROWSER_URL=http://127.0.0.1:4173 SWDR_CHROMIUM=/usr/bin/chromium
npx playwright test tests/migration.spec.ts -g 'completed-frame proxy' --project=chromium --trace off --workers=1
SWDR_LARGE_SCRIPT=1 npx playwright test tests/migration.spec.ts -g 'completed-frame proxy' --project=chromium --trace off --workers=1
```

## Historical rc.1 evidence

The target is under 50 ms p95 from trusted keydown through a completed-frame proxy on a 175-page screenplay. The Playwright fixture scrolls to and types inside a live ProseMirror action paragraph, verifies committed text, and records elapsed time at the second animation frame after each trusted input. The release benchmark discards 16 warmup keystrokes and takes three independent 64-sample runs in different paragraphs. The reported statistic is the median of the three per-run p95 values. Raw samples, browser/OS, viewport, host load and individual p95 values are retained as a Playwright attachment.

| Build | Environment | Samples | Result |
| --- | --- | --- | --- |
| Original main `af56be84280966ab923b592a9990707a87c622db` | Chromium 156.0.8078.79, Linux 6.18.64, x64, 1440×900 viewport | 64 | 40.30 ms p95 using the earlier input-event start on 175 pages |
| 1.0.0-rc.1 checkpoint `dcb34d1cbe67f1af5f4c529c1fa8115b0a5afedf` | Chromium 156.0.8078.79, Linux 6.18.64 x64, 1440×900 viewport, two CPU quota. Load average 3.41 / 8.77 / 8.86 | 175 pages, 3 × 64 | 31.10 ms median p95 on first attempt. Run p95s were 37.50, 31.10 and 26.40 ms |
| Integrated checkpoint `cc4b5523388483db6affe1945ca1d857ee0ce26b` | Chromium 156.0.8078.79, Linux 6.18.64 x64, 1440×900 viewport, two CPU quota. Load average 1.91 / 3.43 / 5.73 | 175 pages, 3 × 64 | 33.60 ms median p95 on first attempt. Run p95s were 28.40, 34.90 and 33.60 ms |
| Release candidate `670cdfced0a364c83de4786b156dc3e58de77775` | Chromium 156.0.8078.79, Linux 6.18.64 x64, 1440×900 viewport, two CPU quota. Load average 1.54 / 2.47 / 4.55 | 175 pages, 3 × 64 | 32.20 ms median p95 on first attempt. Run p95s were 32.20, 30.50 and 40.40 ms |

[Raw release samples](docs/release-evidence/typing-670cdfc.json) · [Raw samples from `cc4b552`](docs/release-evidence/typing-cc4b552.json) · [Raw samples from `dcb34d1`](docs/release-evidence/typing-dcb34d1.json)

Reproduce with `SWDR_CHROMIUM=/usr/bin/chromium npm run test:browser -- tests/migration.spec.ts -g 'completed-frame proxy'`. Install the pinned browser or point the config to the supported local binary. Record a pass on retry as flaky. Do not combine the benchmark with installations, builds or parallel browser engines on shared workers.

The release production build emitted a 1.64 MB index module (536.18 KB gzip) and a Vite 500 kB chunk warning. The typing target covers foreground local editing. Concurrent indexing, large-project load and hosted co-writing latency require separate measurements.
