# SWDR performance release report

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
