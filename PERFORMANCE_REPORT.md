# SWDR performance release report

## 1.0.0 local candidate · 14 December 2026

**3 of 10 workload and pace combinations met the first-frame target.** The threshold is strictly below 16.7 ms at p95. Times below are milliseconds. A completed input test checks text integrity, selection and persistence. Its completion alone does not establish acceptable responsiveness.

### Measured build and method

Browser build `6f6159d2da4d51c4a2b6e19ca1ce2a8b19f0f2bf` matched the independently rebuilt package tree byte for byte. The profile records the invoking checkout `64b0f8990ccbd1fd23a78647c7807904d1ec850b`. Changes after the build touch tests, evidence, packaging inventory and documentation. The app, server and bundler inputs are unchanged.

Linux 6.18.64 x64, Intel Xeon Platinum 8573C, five visible CPUs with a four-CPU quota, 16 GiB cgroup memory, Node 24.22.3 and Chromium 148.0.7778.96, 1440 × 900, foreground, one Playwright worker. [Method and commands](docs/editor-benchmark.md). This is a shared virtual host. No physical display, input or customer hardware latency claim follows from animation callbacks.

After 16 warmups per fixture, the test types 128 keys in the middle with a 32 ms pause after each press, then 96 keys near the end with no added delay. It compares text before and after reload. The film fixtures assert their opening page counts. The last episode of the two-season series has 30 pages, with 36 cast members and the intelligence drawer open. The first callback can precede actual paint.

| Fixture | Sustained p50 / p95 / p99 | Below 16.7 | Rapid p50 / p95 / p99 | Below 16.7 |
| --- | ---: | --- | ---: | --- |
| [30 pp](docs/release-evidence/v1/typing/chromium-30-attempt-1.json) | 3.8 / 18.4 / 35.2 | **No** | 8.7 / 17.6 / 58 | **No** |
| [120 pp](docs/release-evidence/v1/typing/chromium-120-attempt-1.json) | 4.3 / 17 / 33.7 | **No** | 8.1 / 16.6 / 21 | Yes |
| [175 pp](docs/release-evidence/v1/typing/chromium-175-attempt-1.json) | 3.4 / 15.8 / 17.3 | Yes | 8.9 / 16.6 / 25.8 | Yes |
| [285 pp](docs/release-evidence/v1/typing/chromium-285-attempt-1.json) | 4.5 / 16.9 / 25.2 | **No** | 9.3 / 17.1 / 19 | **No** |
| [24 episodes](docs/release-evidence/v1/typing/chromium-series24-attempt-1.json) | 5.3 / 33.8 / 60.3 | **No** | 7.8 / 18.1 / 155.4 | **No** |

The series recorded 9 completed worker jobs. 2 sustained and 16 rapid input events fell within measured worker round trips. These include queue time. The raw files retain the individual samples, load averages, input delay and second-frame timings.

**The series is the highest-risk fixture.** Its sustained first-frame p95 was 33.8 ms and its rapid p99 reached 155.4 ms. The same workloads recorded 18.2 and 72.2 ms respectively in the earlier integration run. The hardware and sample sizes cannot isolate the cause. Capture main-thread tasks, worker transfers and display timing together before attributing the stalls to a single phase.

### Phase p95

| Fixture | Transaction | Map decorations | Map styles | Update view | Convert | Paginate | Page decorations | Geometry | Index | Write |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 pp | 0.4 | 0.1 | 0.1 | 0.9 | 1.2 | 5.4 | 3.2 | 2.5 | 2 | 104.9 |
| 120 pp | 0.3 | 0.1 | 0.1 | 0.8 | 2.6 | 7.1 | 5.6 | 11.3 | 2.3 | 437.5 |
| 175 pp | 0.3 | 0.1 | 0.1 | 0.7 | 2.5 | 7.6 | 65.2 | 5.9 | 1.7 | 467.4 |
| 285 pp | 0.3 | 0.1 | 0.1 | 0.8 | 4.5 | 25.1 | 11.7 | 20.6 | 1.8 | 1185.4 |
| 24 episodes | 0.3 | 0 | 0.1 | 1.1 | 0.8 | 2.6 | 3.1 | 3.5 | 3.1 | 415 |

The phase samples include setup and warmup. They are nested and sometimes asynchronous, so adding the columns would misrepresent input delay. Write measures the IndexedDB transaction including queue time, excluding the editor timer. Sparse persistence results can be dominated by one transaction. View update excludes subsequent paint.

At 285 pages the project-write p95 reached 1,185.4 ms and pagination reached 25.1 ms. Writing remains journalled, but a slow persistence queue enlarges the recovery window. Check the time from input to durable storage under rapid input and storage pressure independently of frame latency.

### Historical second-frame gate

| Pages | First callback p95 | Message task p95 | Second callback p50 / p95 / p99 | Per-run second p95 | < 50 ms |
| ---: | ---: | ---: | ---: | --- | --- |
| [175](docs/release-evidence/v1/typing/chromium-historical-175-attempt-1.json) | 15.9 | 18.4 | 31.7 / 32.5 / 36.6 | 32.3 / 32.5 / 33.5 | Yes |
| [285](docs/release-evidence/v1/typing/chromium-historical-285-attempt-1.json) | 16.3 | 19.9 | 31.4 / 32.5 / 43.3 | 31.8 / 33.5 / 32.5 | Yes |

The original test still uses the median of three 64-key p95s after 16 discarded warmups near the beginning. Its 50 ms assertion applies only to the second callback. It cannot be substituted for the mid-script and rapid first-frame target.

### Startup and offline cost

The entry fell from 1,698.40 kB to 1,054.44 kB (37.9% smaller). Vite reports 348.27 kB gzip and still warns about the 500 kB chunk threshold. The initial HTML also preloads React (223.19 kB), giving 1,277.63 kB initial JS plus 372.95 kB CSS before fonts and further requests. The worker precaches 104 static files totalling 3,746,506 bytes before HTTP compression. It can retain one prior static shell. A reduced entry chunk does not imply an equally small offline install.

Editor segmentation bounds ProseMirror updates, page measurement is batched, project indexes are shared, and large projections use cancellable workers. Local fallback and some formatting work still use the foreground. Editor, project, production, interchange and specialist routes split independently. The earlier 1,009.48 kB entry lost initial keyboard input when opening a cold search. Keeping the palette in the shell restored immediate input.

### Earlier integration run

At `37c0b48`, 5 of ten combinations met the first-frame threshold. The previous build is retained here to avoid choosing a favourable sample. Differences between runs cannot be attributed solely to code changes.

| Fixture | Sustained p50 / p95 / p99 | Below 16.7 | Rapid p50 / p95 / p99 | Below 16.7 |
| --- | ---: | --- | ---: | --- |
| [30 pp](docs/release-evidence/v1/typing/earlier/chromium-30-attempt-1.json) | 4.2 / 15.5 / 17.5 | Yes | 8.8 / 18.2 / 20 | **No** |
| [120 pp](docs/release-evidence/v1/typing/earlier/chromium-120-attempt-1.json) | 3.5 / 15.3 / 17.8 | Yes | 8.4 / 16.8 / 24.6 | **No** |
| [175 pp](docs/release-evidence/v1/typing/earlier/chromium-175-attempt-1.json) | 3.7 / 16.4 / 17.7 | Yes | 8.5 / 16.2 / 18.2 | Yes |
| [285 pp](docs/release-evidence/v1/typing/earlier/chromium-285-attempt-1.json) | 3.6 / 14.9 / 18.1 | Yes | 8.5 / 17.2 / 18.1 | **No** |
| [24 episodes](docs/release-evidence/v1/typing/earlier/chromium-series24-attempt-1.json) | 4.8 / 18.2 / 36.3 | **No** | 7.8 / 21.2 / 72.2 | **No** |

| Pages | First callback p95 | Message task p95 | Second callback p50 / p95 / p99 | Per-run second p95 | < 50 ms |
| ---: | ---: | ---: | ---: | --- | --- |
| [175](docs/release-evidence/v1/typing/earlier/chromium-historical-175-attempt-1.json) | 15.8 | 17 | 31.8 / 32.1 / 32.3 | 32.1 / 32.1 / 32.1 | Yes |
| [285](docs/release-evidence/v1/typing/earlier/chromium-historical-285-attempt-1.json) | 15.8 | 18.2 | 31.4 / 32.2 / 41.7 | 32.1 / 32.2 / 34.8 | Yes |

Repeat on representative Mac and Windows devices using the same page inputs. Check rapid input and the live series drawer with save traffic. Record long frames alongside worker transfer, conversion and transaction traces before tuning. Preserve the full dataset including misses.

---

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
