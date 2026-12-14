# Reproducing the editor benchmarks

Run from a clean checkout with Node 22 or later. Keep the same browser binary, viewport, CPU quota and display settings for each comparison. Record power mode and device model for physical hardware trials. Stop builds, other test suites and background workloads until the measurements finish.

```sh
npm ci
npx playwright install chromium
npm run build
npx vite preview --host 127.0.0.1 --port 4191 --strictPort
```

In a second terminal, from that checkout, choose a fresh output directory per invocation. The harness records the Git revision of the checkout. The server must serve the matching build.

```sh
export SWDR_BROWSER_URL=http://127.0.0.1:4191
export SWDR_PROFILE_DIR="test-results-typing/$(git rev-parse --short HEAD)-$(date -u +%Y%m%dT%H%M%SZ)"
npx playwright test tests/editor-profile.spec.ts --project=chromium --trace off --workers=1
npx playwright test tests/migration.spec.ts -g 'completed-frame proxy' --project=chromium --trace off --workers=1
SWDR_LARGE_SCRIPT=1 npx playwright test tests/migration.spec.ts -g 'completed-frame proxy' --project=chromium --trace off --workers=1
unset SWDR_PROFILE_DIR
```

## Reading the measurements

The primary performance target is a first animation callback p95 **below 16.7 ms**. A callback can precede paint. Keyboard delivery, CPU scheduling, browser layout, refresh rate and host load affect the interval. Measure physical key-to-pixel latency on target hardware separately.

[The profile matrix](../tests/editor-profile.spec.ts) imports synthetic native archives through the application. It checks the displayed opening page count for 30, 120, 175 and 285-page films. A fifth fixture has two seasons of twelve episodes. Its final episode is a 30-page script. Each earlier episode contains one scene with 36 speaking roles. The Series Intelligence drawer queries the live network. Saves during input trigger new worker projections. The overlap field counts keys whose timestamps fell inside an actual completed worker round trip, including message queue time.

Each case discards 16 warmups. It measures 128 keys midway through the manuscript with a 32 ms pause after each press, then 96 keys near the end with no added delay. It checks the resulting paragraphs before and after reload. Read `sustained.targetMet` and `rapid.targetMet` separately. A successful Playwright run establishes completion and text integrity. Any false target field remains a performance failure.

Raw durations use milliseconds and nearest-rank p50, p95 and p99. The profile also records editor transactions, presentation and page/comment decoration mapping, ProseMirror view updates, document conversion, pagination, project indexing, page sizing and IndexedDB project transaction completion. Phase samples include initial load and warmups, exclude the final reload and can overlap. Mapping runs inside transaction application. View update time excludes deferred browser paint. The IndexedDB interval includes queuing and durability work. It excludes the editor's draft timer.

[The historical proxy](../tests/migration.spec.ts) still discards 16 warmups, waits for two animation callbacks after each input, and takes three 64-key runs near the start of the draft. Its release assertion remains the median of the three second-frame p95s below 50 ms. The other reported percentiles use the same median-of-runs convention. Preserve all attempts. Passing on retry counts as flaky.

## Editor safeguards

Long drafts use groups of 32 top-level ProseMirror nodes on load. Groups keep both halves of dual dialogue together. The native archive still contains the original sequence of blocks. The view keeps measured offscreen section heights while the manuscript remains selectable. [Model tests](../tests/writing-segments.test.ts) check joins, splits, history, identities, styles, revision metadata and remote edits. [Browser checks](../tests/writing-segments.spec.ts) verify page spacing, cross-boundary selection, keyboard navigation, typing and reload. Repeat them in each engine after changes to the schema, pagination or CSS.
