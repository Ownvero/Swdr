# Relationship evidence and scale

On 12 December 2026 the relationship query for 100 characters, 24 episodes and 4,950 pairs took **156.75 ms median**, down from **402.41 ms** on release `df41684568cb0081b2b9d9b3220acca30f30188b`. This is a 61.0% reduction in elapsed time for a cold query under shared load. Rendering, portrait decoding, database reads and typing are outside this measurement.

| Build | Seven samples, ms | Median, ms |
| --- | --- | ---: |
| [Release snapshot](release-evidence/network-baseline.json) | 335.35, 317.90, 500.14, 402.41, 312.81, 523.92, 420.50 | 402.41 |
| [Integrated relationship changes](release-evidence/network-candidate.json) | 156.75, 82.90, 135.55, 200.70, 279.39, 248.57, 126.73 | 156.75 |

The [fixture](../scripts/story-network-benchmark.ts) builds two seasons of twelve episodes. All 100 speakers have cues in the first scene. Exactly 300 pairs have authored alliances. The remaining 4,650 share a scene without any asserted relationship. The timed interval covers the unfiltered story query, every character’s connections and the full pair list. Each iteration uses a fresh project. One warmup is excluded. Assertions check all 100 degrees, total pairs and authored pairs.

The runner used Node 24.22.3 on Linux x64, Intel Xeon Platinum 8573C, four CPU quota and 16 GiB memory. The paired run used the baseline archive followed by the development checkout, with other builds and browser tests active. An earlier exploratory run during development gave 313.72 and 42.38 ms. Load varies considerably here. Use an idle host and repeat both measurements for a hardware budget.

## Reproduce

Use `npm ci` in the candidate and in a clean copy of the baseline revision. Copy the benchmark script into the baseline’s `scripts` directory for comparison. Run the first command in both directories and the tests in the candidate.

```sh
node --import tsx scripts/story-network-benchmark.ts
node --import tsx --test tests/story-network.test.ts tests/story-analysis.test.ts tests/story.test.ts
npx playwright test tests/story-network.spec.ts tests/story-map.spec.ts tests/story.spec.ts -g 'explores the relationship|follows a relationship|shows everyone a character'
```

The focused run passed 20 local tests and three Chromium checks on the Vite build. The browser checks covered zoom, pan, fit, minimap navigation, keyboard pinning and navigation, changing the reveal, filtering by bond, grouped and plain lists, directed state changes, deletion, and a jump from history to an exact passage. The interaction test writes desktop and phone screenshots into its Playwright output directory.

## What changed

- One weakly held index per immutable query result caches both directions, interaction history and script evidence. The former implementation rebuilt the full relationship history for each character. Shared scenes now anchor to the later of the two cue lines and expose every shared scene in the inspector.
- Shared-scene evidence observes the season, episode, act, sequence, scene and reveal boundaries, including a cutoff inside a sequence. Independent fixtures caught future shared scenes and ambiguous first names in the prior implementation. Ambiguous cue matches no longer assign the last matching cast member.
- The [baseline ellipse](research/studio-workflows.md) placed all 100 adjacent pairs closer than one avatar diameter. The [layout test](../tests/story-network.test.ts) checks all 4,950 pairs at 100 characters. It finds zero intersections between 168 × 136 model-space caption areas in the standard, narrow and pinned layouts. Minimum centre spacing in the standard layout is 176 units.
- The map retains the selected portrait, independent reciprocal and one-way channels, and explicit evidence. Use the arrow keys between portraits, Shift with an arrow to reposition, P to pin or release, plus and minus to zoom, and Home to fit. Drag empty space to pan, drag a portrait to pin, or click the minimap to centre on a region. The reveal slider uses the same cutoff as the rest of the workspace.

## Limits

The geometry checks are deterministic model tests. They do not establish frame rates or screen-reader support for a 100-person browser session. In views with over 120 pairs, the map draws the active character’s neighbourhood and the selected pair. The list offers all matching pairs in batches of 32. Crowded edge labels yield to portraits, and distant zoom hides captions. Pins remain local to the mounted canvas and are discarded when it closes. Groups use the writer’s bond labels, including Family, Faction and Rival. They do not assert faction membership or infer sentiment from a shared scene. Large cold queries still run synchronously when entering the story workspace.
