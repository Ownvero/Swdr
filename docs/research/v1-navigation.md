# History navigation and input verification

14 December 2026. Local component review on Linux x64, Intel Xeon Platinum 8573C with a four-CPU quota and 16 GiB memory limit. Playwright 1.60.0, WebKit 26.4, Firefox 150.0.2 and Chromium 148.0.7778.96. All runs used the built client, a loopback Vite preview on port 4195 and a fresh browser context. These checks concern the isolated research branch. The integrated release matrix takes precedence.

## Final D-31 verification

On the frozen app `6f6159d` the strengthened 12-destination test passed in Chromium, Firefox and WebKit. WebKit completed in 23.8 seconds serially and 34.4 seconds with all three engines active. Both runs used the existing 60-second limit with trace capture off. [Full timing and original outcomes](../../ACCEPTANCE_MATRIX.md). The diagnostic failures below remain in the record.

## D-31 · Continuous history tour during development

**PARTIAL.** The original [Studio run](../release-evidence/studio/browsers.json) exceeded its 60-second test budget near Import. The repeated failures below implicate cumulative time under CPU contention. There was no consistent failing link. The old test also clicked a project breadcrumb present on both pages without checking the restored content after browser Forward.

- At Studio `f999de01133de17a64e586ef2d178bcaf25572c0`, three concurrent traced WebKit copies all passed through five Forward calls before exceeding the same test budget at Breakdown or Shots. A traced Chromium run passed in 24.0 s. A concurrent Firefox run reached the Home checks before its budget expired.
- At `38ab0d35437a23d04461df017e6c3cf52be69273`, the original tour with one WebKit worker, tracing on and other jobs sharing the host reached Import and timed out during the final Forward. The trace recorded 41.5 s in 36 clicks, 9.9 s in 66 assertions and 5.2 s in 11 completed Forward calls. These timings include automation and tracing overhead.
- With the client changes in `4f09fcc1047faf3ea2de136d74650d5cd58e49ca`, the original continuous traced WebKit journey completed in 41.6 s with one worker. The strengthened test also encountered a 60 s timeout during Call sheets while multiple builds and tests were running. The captured page contained the correct Overview heading. The historical failure remains recorded.

### What changed

[App](../../src/App.tsx) now reuses the current route object when two browser events encode the same destination. [Overview](../../src/ProjectView.tsx) indexes episodes, shares scene counts and checks adjacent rows for each move control. The original implementation filtered every visible row twice per document, looking up the episode with a linear scan each time. The sorted order already groups each season and all unassigned scripts. The [organising journey](../../tests/organize.spec.ts) now checks the disabled boundaries before and after a reorder.

The [browser test](../../tests/shell-navigation.spec.ts) keeps all 12 sections in one history, including the shared page and Home checks. Independent visibility and active-link checks run together. Each Forward now requires the previous destination URL and the actual heading or editor before the breadcrumb is used. Errors from the shared tab are collected too. No timeout, retry count, load fixture or application grant changed.

### Diagnostic samples

A separate headless WebKit probe opened The North Shore and followed Outline → Back → Forward → project breadcrumb three times. A capture-phase listener logged click, popstate and hashchange. A React DevTools hook logged commit times on the same performance clock. In both builds, every history traversal emitted popstate followed by hashchange. The table gives the time from hashchange to the next React commit before the next action, in event order, rounded to whole milliseconds. Workload varied with other local builds. These are diagnostic observations, not typing latency or controlled speedup measurements.

| Build | Back 1 | Forward 1 | Back 2 | Forward 2 | Back 3 | Forward 3 |
| --- | --- | --- | --- | --- | --- | --- |
| 38ab0d3 | 328 | 112 | 172 | 49 | 313 | 39 |
| 4f09fcc | 7 | 3 | 12 | No intervening commit | 5 | 0 |

### Reproduction

Run on an otherwise idle machine with the normal browser libraries installed. Stop the preview before switching source revisions. Keep the same 60 s test timeout. Use a separate terminal for the tests.

```sh
npm run build
npm exec vite -- preview --host 127.0.0.1 --port 4195 --strictPort
```

```sh
export SWDR_BROWSER_MATRIX=1 SWDR_BROWSER_URL=http://127.0.0.1:4195
npx playwright test tests/shell-navigation.spec.ts --project=webkit --grep 'every page has' --workers=1 --trace on
npx playwright test tests/shell-navigation.spec.ts --project=webkit --grep 'every page has' --workers=3 --repeat-each=3 --trace on
npx playwright test tests/shell-navigation.spec.ts tests/organize.spec.ts --grep 'every page has|scaffolds a series' --workers=1 --trace off
```

## Command search during text composition

**VERIFIED for synthetic keyboard events.** On the original client, Chromium navigated to Call sheets when Enter carried the legacy IME code 229, so the search field disappeared. After [the fix](../../src/shell/CommandMenu.tsx) at `38ab0d3`, the command-palette journey passed in Chromium (5.4 s), Firefox (9.8 s) and WebKit (8.4 s), with two workers. The test requires search to retain focus and its text for both composition signals, then checks that ordinary Enter runs the selected command. Physical IME behaviour remains an independent release check.

```sh
npx playwright test tests/shell-navigation.spec.ts --grep 'the command palette jumps' --workers=2
```

A later six-case, single-worker check with tracing off overlapped other builds. Chromium passed the season reorder in 12.5 s and reached the 60 s tour limit. The remaining check was interrupted during Firefox setup for the season reorder to release CPU for integrated verification. Three cases did not start. The unchanged global timeouts are part of all these results.
