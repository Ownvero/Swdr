# SWDR 1.0.0 • 14 December 2026

## Integration log

* Continued `codex/swdr-story-studio-rc` at `f999de01133de17a64e586ef2d178bcaf25572c0` after checking all remote heads. No branch contained a later revision of Studio. This branch now opts out of automatic Vercel Git deploys. Leave the live database, main, release branch and production alias alone.
* Installed the lock and ran the disposable PostgreSQL 18 suite at that exact revision. All 190 tests passed with no skips. The committed rc.2 receipts record 191/192 browsers and two isolated WebKit repeats. Git contains 11 Studio comparisons and the standalone capture. The separate 188-image ZIP has a recorded digest, but neither the checkout nor the connected Drive supplied the archive. Retain all originals.
* Six worktrees cover licensing, security, editor, story, interchange and workflow research. Local Playwright uses its pinned engines. The missing WebKit runtime libraries were taken from signed Debian 13 repositories into the user's local browser runtime. No paid services, live price changes or deployment are part of this checkpoint.
* Neon refused the new project because Vercel manages the organisation. The dedicated preview still has authentication on all deployments. Keep the build local until a separate empty database can be attached as described in [the runbook](docs/release-runbook.md).

## Implementation and candidate selection

* Recovered the editor and Studio data model in place. The six workstreams contributed independent commits. See [the reference audit](docs/research/v1-workflows.md), [editor method](docs/editor-benchmark.md), [access policy](docs/plans.md), [team review](docs/team-release-security.md) and [interchange scope](docs/interchange.md).
* `37c0b48847ea4c349cddb6b0188645de4f57ab0b` passed 219 tests with a disposable database, the two historical typing assertions, the strengthened 12-destination history exercise in all three engines and a standalone Linux installation. The broad regression run exposed five lost-input failures in Chromium and Firefox. Stopped that run for correction. Initial lint also reported an unqualified browser global in the new verification script.
* `6f6159d2da4d51c4a2b6e19ca1ce2a8b19f0f2bf` restores synchronous command search and fixes script lint. A separate Git archive of this revision supplies the final browser build. Keep this exact application source unless a release blocker requires another build. No changes to assertions, navigation timeouts or benchmark limits for the retry.
* Populate the package SBOM with the licence IDs from matching installed dependencies. Gitleaks reported an ARIA keyboard shortcut as a generic API key in the Outline source and its matching compiled asset. Checked the actual strings. They describe Shift plus the arrow keys.

## Final local results

The independent archive and working checkout built identical site trees. Packaging change `b7243f3` added licence IDs to the SBOMs. The signed installed Pro rehearsal, Free install, two-way upgrade and backup exercise and 219 local tests passed. The three-engine sweep passed 209/210 first attempts. Firefox attempted a graph move while only one node was present. Reproduced under a delayed worker and required all five nodes before movement in `3bcada5`. The stronger test passed six times. The 12-section tour passed separately in every engine under both worker counts. WebKit took 23.8 and 34.4 seconds. The typing profiles ran from `64b0f89` with the frozen client. Three of ten first-frame workloads met target and both historical second-frame p95s were 32.5 ms. See [the final report](FINAL_BUILD_REPORT.md). Leave approval and external checks open.

## Reopen the 1.0.0 candidate

1. Run `git fetch origin` and `git switch codex/swdr-story-studio-rc`. Compare `git rev-parse HEAD` with `git rev-parse origin/codex/swdr-story-studio-rc` and inspect `git status --short`. Preserve any newer changes. Use the complete branch tip, including test and packaging corrections.
2. Frozen app `6f6159d2da4d51c4a2b6e19ca1ce2a8b19f0f2bf`, packaging inventory `b7243f3d79c049c73185aa70085dd9206313abb3`, integrated verification `3bcada5507de2d8d5502f4bee9ec89d0811a28bf`. Check `git diff 6f6159d HEAD -- src server api public index.html package.json package-lock.json vite.config.ts vercel.json scripts/portable-launch.mjs`. Empty output identifies unchanged runtime inputs. Any change requires another build and new evidence.
3. Use the [commands and original outcomes](ACCEPTANCE_MATRIX.md), [gallery, rollback and secret verification](docs/release-evidence/v1/README.md) and [performance method](docs/editor-benchmark.md). Keep failed attempts. Extract to a fresh folder. Preserve the browser origin and profile, native backups and exported originals.
4. Address [D-25](DEFECT_REGISTER.md) and preserve the six successful D-31 history checks for each new app build. Verify accessibility and keyboard hardware, vendor files, physical printing and founder scenarios before broader use. Keep the checkout private and the earlier release branches unchanged.
5. When the Marketplace owner can create an isolated project, continue from [the protected preview instructions](docs/release-runbook.md). Confirm an empty database, scoped credentials and authentication before synthetic testing. Run [team checks](docs/team-release-security.md), [Stripe test and recovery](docs/plans.md) and [provider validation](docs/ai.md). Retain separate results for each service.
6. Require owner and legal approval of distribution, existing promises, the proposed price and activation policy. A fresh explicit release instruction is required before any production change, protected merge or stable publication.

# SWDR studio candidate · 12 December 2026

Integration branch `codex/swdr-story-studio-rc` starts at the audited `release/swdr-v1.0.0` commit `df41684568cb0081b2b9d9b3220acca30f30188b`. No production promotion is part of this work.

## Recovery

Checked every remote branch and tag. There were no tags. Main is 35 commits behind. The amazing-bohr, funny-babbage, inspiring-gates, swdr-rea-rebuild and codex/swdr-workspace branches are ancestors. The sole additional patch on beautiful-feynman is already applied (`git cherry`). The six compliance branch commits include licensing proposals reserved for the owner. Its entire LICENSES tree, copying script and third-party notices already match this release. Preserve the one-off plan, private hosting and user data. The repository guidance files stay intact.

Isolated the exact release tree with git archive. Used the locked toolchain on Node 24.22.3 and Linux x64. Plain npm test skipped six database groups. With the disposable embedded PostgreSQL harness all 150 tests passed with no skips. Chromium and cross-engine characterization in progress.

## Improvement register

| Area | Observed at baseline | Acceptance evidence to collect |
| --- | --- | --- |
| Writing | Wrapped desktop controls, indirect shortcuts, missing General and Cast List | Command parity, selection, undo, navigation, import and recovery tests |
| Navigation | 14+ sidebar items compete with the page, project and story headings repeat | Focused primary navigation, episode and recent document access, legacy routes |
| Visual design | First-run tour competes with resume, uniform status cards, initials in circles | Compare rendered light, dark and narrow tours, verify contrast and focus |
| Intelligence | Opening graph lacks premise or source-led introduction, filters scattered, derived scenes can escape scope | Six destinations, linked evidence, stricter reveal, synthetic narratives and large casts |
| Portability | Partial fidelity for document formats, host-reserved keys, offline test failures | Archive and conversion results, offline shell, explicit hardware and vendor gates |
| Performance | Release double-frame proxy 32.2 ms, no separate foreground processing sample | Preserve existing measurement, record direct foreground timing and larger scripts |
| Release | Seven failures across two engines, hosted verification and commercial approval outstanding | Reproduce and rerun, package locally with notices, retain external gates |

## Engineering references

Inspected outside the product tree on 12 December. No research code is bundled.

- [Matt Pocock skills, MIT](https://github.com/mattpocock/skills/tree/8497ce434abe59d36dc159ef47d46b4f84912c4f/skills/engineering) — public behaviour tests, small checks before broad reruns, recreate browser failures with a controlled input.
- [Meta Astryx, MIT](https://github.com/meta/astryx/tree/ad659c0a28cda736be9fcc60a38b868f30d75c5e) — inspected Doctor, library and shell guidance, keep Core, theme and CLI pinned together at 0.7.16.
- [Damir Sokolovsky’s Unslop, CC BY 4.0](https://github.com/heydamir/unslop/tree/896748a3220f50b16070b065941d9abba9e9b4f3/skills/unslop) — review spacing, colour, icons, copy, type, layout, detail, imagery and motion against captures.
- REA, official workflows and open-source application references are recorded separately in the research log.

## Visual direction

SWDR helps screenwriters develop a story and carry it into production.
Keep the writing surface quiet and the project library inviting.
Draw from paper, ink, graphite and the blue of the harbour in the sample script.
Put illustration in project covers and portraits, leaving controls restrained.
Use the exact scene or episode reference as the recurring link from an observation to its source.

## Workspace checkpoint

- [Comparative workflow research](docs/research/studio-workflows.md) records nine passive REA observations, open-source implementation reviews and actual round trips. The three affected FDX fixtures now disclose their editable metadata losses.
- Captured both baseline appearance tours. On the first local Chromium 148 pass 53 of 55 cases succeeded. Clipboard write permission was denied. The large-script check missed under load and needs an isolated measurement. Tracked separately from the seven historical cross-engine failures, all of which reproduced and then passed on the original application with corrected browser fixtures.
- Project library and shell now use original offline covers, a resume or example scene, a compact document rail, production disclosure and recent scripts. The project brief folds away below active work. Story has six named tabs, retained aliases and a persistent filter group. Scope is propagated to the projected records, source pickers, command results, writer and AI context. The new overview and scene-boundary test failed against rc.1 and passed against the running development build.
- Local portrait and casting changes passed the focused Chromium workflow and old archive / retained asset checks. The relationship benchmark compares the two-season 100-person case in [network evidence](docs/network-benchmark.md). The integrated matrix remains a separate gate.

## Story and recovery checkpoint

The first integration passed 61 Chromium functional tests with the timing test held separately. The follow-up adds zoomable story and reveal lanes, optional calendar and fact fields, unanswered setup and contradiction review, and reviewed beat-to-scene order. It keeps project-wide outputs behind a deliberate scope change. The new browser case verified that a marked setup linked to its source and never entered an approved snapshot. The first candidate timing experiment on Chromium 156 measured 35.7 ms on 175 pages and 45.6 ms on 285 pages at the second frame with tracing off. The 16.7 ms goal remains open.

The offline collaboration investigation identified premature confirmation of a save and a pending-edit race on poll. Two isolated reruns of the co-writing case passed in all three engines. Checked independent backup decryption, damaged input, wrong passwords and browser export to a clean profile. Incomplete model streams cannot be inserted. Versioned web and portable PWA packaging scripts are in place. A 192-case cross-engine functional run is underway.

## Verification checkpoint

A role-only downgrade failed in Chromium and Firefox when the manuscript contents stayed identical. Stopped that superseded run after 115 passes and two failures. Fixed the stale editing state, retained permitted offline text as a read-only conflict, and added tests for narrower access and final revocation. Restarted the entire functional browser matrix with the fixed production build.

On an independent five-scene film, the scanner recovered four speakers, all three shared pairs and the five correct reveal prefixes. No relationship labels were assigned. A separate fixture checks possession, dates, age, setup links and premature knowledge. A message that somebody suspects a fact does not establish that they know it. The long-draft editing path skips unrelated presentation work on inline transactions, with a fresh-layout equivalence test.

Compared light and dark views and added narrower captures. Fixed the interactive chart semantics and dark project row contrast reported by axe. All 26 repeat scans returned zero violations on the sampled WCAG A and AA rules. Portability checks include separate web and loopback PWA bundles, SHA-256 verification and an isolated installation trial.

## AV review

Manual comparison of the supplemental timed-script screenshots caught white cue text against a fixed white table in dark mode. The new Chromium contrast assertion failed at 1.016 to 1 before the change. The cue table now uses the same theme surface as its time column. Check both themes in all engines and regenerate the packages after this visual fix.

The AV regression test and the existing retiming workflow passed in Chromium, Firefox and WebKit, nine passes in total. Rechecked the screenshot and both appearances with axe. Updated the 188-image comparison archive and verified each image against the originals. The 28 automated accessibility samples and 48 viewport width checks were clear. Removed an unused fixture argument identified by lint.

## Studio review handoff · 12 December

The last application change is [6bd8f70](https://github.com/kierantrestain/Swdr/commit/6bd8f707603b0d31a0153b16a611707c1c56de21). Documentation and evidence follow on the same branch. No production, hosting, subscription, payment, licence or ownership changes were made.

- On `ec3c151`, 191 of 192 functional browser cases passed with three workers. WebKit’s section tour ran into the one-minute timeout at Import. The same case passed twice with one worker on the final CSS build at 25.6 and 23.8 seconds. AV contrast and retiming passed 9/9 on that build. All seven historical failures have a controlled reproduction and a corrected-fixture pass.
- The local suite passed 190 tests with real disposable PostgreSQL, including a complete repeat on the final package source in 28.35 seconds. Typecheck, lint and build passed. Astryx Doctor on dist passed 22 checks with no warnings. The source review retained 1,990 findings under one warning.
- At 175 pages the two-frame comparison was 34.4 to 32.2 ms. First-frame p95 increased from 25.4 to 27 ms. At 285 pages the proxy measured 56.3 ms, then 46.2 ms on retry. Both long-script results are recorded. The desired 16.7 ms was missed.
- Verified the two new install packages against the final asset inventory. Installed the extracted portable archive in a fresh Linux Chromium profile, confirmed standalone mode, all ten automated number commands, selected text, undo, redo, offline reload and removal. No physical Mac or Windows hardware was available. Preserved all 188 original comparison images in the separate visual review download.
- [Release report](RELEASE_STATUS.md) · [Capability limits](FEATURE_REGISTER.md) · [Defects](DEFECT_REGISTER.md) · [Browser and narrative checks](ACCEPTANCE_MATRIX.md) · [Visual review](docs/release-evidence/studio/README.md) · [Performance](PERFORMANCE_REPORT.md) · [Shortcuts](SHORTCUT_GUIDE.md)
