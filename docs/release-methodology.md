# Upstream methods and competitive workflow evidence

Inspected 10 December 2026. Git branches were read at the commits below. Research packages remained outside the SWDR checkout and production dependencies.

| Source | Pinned HEAD | Relevant source and application |
| --- | --- | --- |
| Matt Pocock Skills, MIT | `de544d8daf3a6da0c6e55fee8b0c136bef0b1b8e` | Read `skills/engineering/diagnosing-bugs`, `codebase-design`, `domain-modeling`, `improve-codebase-architecture` and `tdd`. Reproduced the legacy portrait behavior through `resolveCharacterPhoto` with an independently specified expectation, observed red, changed the production resolver and reran the public contract. Preserve existing domain language and keep behavior behind current interfaces. |
| REA, MIT | `8ea89761d442762f893d45f2bf3731bf0dcbdde7` | Read `DISCLAIMER.md` and `.agents/skills/reverse-engineer-anything/references/{evidence-workflows,runtime-observation}.md`. Narrow research to authorized public behavior, keep source, observation, limitations and unknowns together, and use fresh test state. Inspected official public workflow guides with REA 7.1.0 installed only in an external npm cache. After its launch mode timed out twice, an owned, throwaway Chromium instance loaded the public Final Draft revision article, and REA captured the selected public origin passively through loopback CDP. Evidence `ev_a984e711e77cfa03d8c6e352b14bf95987707cf203dc297ab7d702b032e9297e` contains the observed document, revision sets and revision-mark text. No browser storage values, scripts or authenticated product data were requested. |
| Meta Astryx, MIT | `53d70bcf807308003d28b9de624185eb908c2b5a` | Read consumer setup and `packages/cli/clients/cli/commands/doctor.doc.mjs`. Used SWDR's existing pinned 0.7.16 Core and CLI, and kept native Astryx Avatar fallback. No added design system. |
| Unslop, CC BY 4.0 | `8091f22aaf303843caf45528541f746b4767e3de` | Read `skills/unslop/SKILL.md` and its spacing, hierarchy, control, visual and motion review. Apply polish to existing screens. The original replacement icon uses a single writing-specific mark and two primary palette colours. Credit Damir Sokolovsky and link to the repository when reproducing or adapting skill material. |
| OpenDraft, MIT | `6e96f2879dcc7dc655db35b6ef9825194016ceb7` | Read the ProseMirror `frontend/src/editor/pagination.ts`, `frontend/src/utils/fdxParser.ts` and generated export goldens. Useful patterns are a fast path for edits in one block and independent format goldens for dialogue, title page and revision cases. Preserve the Proteus Technologies 2026 MIT notice if shipping substantial upstream code. |

## Public comparative evidence

- Final Draft documents revision sets and line marks for inserted and deleted text, optional page colours, and collated revision labels. This supports testing mark behaviour against deletion as well as entry. [Official Revision Mode guide](https://kb.finaldraft.com/hc/en-us/articles/27813588722708-How-do-I-use-Revision-Mode)
- Celtx documents selecting script words to create a linked catalog asset, automatic character tagging and breakdown propagation to stripboard and reports. Its default automatic catalogues can re-add manually removed characters after an edit. This exposes a test case for preservation of reviewed decisions during changes. [Official breakdown guide](https://support.celtx.com/hc/en-us/articles/216581678-Breakdown)
- WriterDuet documents distinct reviewer workflows for viewing edits and accepting collaborator changes. This supports differentiating revision history from reviewed edits and preserving acceptance under reconnect. [Official revisions collection](https://www.writerduet.com/category/105-revisions) [Official collaborator changes guide](https://www.writerduet.com/article/108-review-accept-collaborator-changes)
- Arc Studio documents a drag-and-drop plot board, beat tags for character, storyline and location, season outlines and side-by-side notes while writing. Test scene and evidence links after beat reordering. [Official story development overview](https://www.arcstudiopro.com/features/story-development)
- Fade In documents page and scene locks, omitted scenes, FDX and Fountain interoperability and coloured revised-page output. Declare each supported conversion field independently and test flags on third-party fixtures. [Official feature overview](https://www.fadeinpro.com/page.pl?content=features)
- StudioBinder publishes 109 support articles under Shoot for call sheets and locations. Verify owner issue versus recipient confirmation and preserve the prior issue when reissuing. [Official Shoot collection](https://support.studiobinder.com/en/collections/10571915-shoot)

Public documentation establishes advertised workflow behaviour with no authenticated trial, performance comparison, or provenance claim about closed-source implementation.

## Independent checks against SWDR `af56be84280966ab923b592a9990707a87c622db`

- Astryx `./node_modules/.bin/astryx doctor --built dist --json` exited 0. 21 passes and 11 info, including compiled Astryx usage. The check explicitly skipped JSX purity because `dist` contains no source. `./node_modules/.bin/astryx doctor --built . --json` exited 0 with 21 passes, 10 info and 1 warning, reporting 1,998 purity diagnostics, partitioned into 843 style, 937 component and 218 icon findings. Artifacts `astryx-baseline.json` and `astryx-source.json`.
- Ran SWDR's `readImport` and the appropriate SWDR exporter on eight goldens downloaded from OpenDraft's pinned `frontend/src/utils/__snapshots__/exportGolden`. Dual dialogue and scene numbers survived FDX and Fountain import and reimport. Feature fixtures retained 74 blocks and scene numbers 1–9 for FDX/Fountain. Locked/omitted FDX retained labels 1, 2, 2A and 3 but no locked page map. Revision FDX retained the revision marker string `2` and disclosed custom metadata limitations. The AV FDX fixture entered as five screenplay blocks, without validating a timed AV row workflow. The OSF sample imported as 75 blocks and survived a conversion to FDX at the block-count level. These are genuine OpenDraft test exports, not evidence of commercial vendor-native format support.

## Release branch selection

The public repository exposed eight original branch tips and 113 reachable commits. The release starts at main `af56be84280966ab923b592a9990707a87c622db`. The table compares the named upstream refs to that main before the release branch was pushed.

| Ref | Main-only commits | Ref-only commits | Release decision |
| --- | ---: | ---: | --- |
| `claude/amazing-bohr-ufsyvr` | 15 | 0 | Already present on main |
| `claude/beautiful-feynman-4wf5oy` | 3 | 1 | Adopt trusted-keydown benchmark `10da3d247fc7a81bb91342baf1d0502269352fd9` |
| `claude/funny-babbage-8dpi0s` | 7 | 0 | Already present on main |
| `claude/inspiring-gates-2f4od7` | 3 | 0 | Already present on main |
| `claude/swdr-rea-rebuild-ykh0ae` | 32 | 0 | Already present on main |
| `codex/swdr-workspace` | 68 | 0 | Already present on main |
| `compliance/product-licensing-20261202` | 0 | 6 | Adopted pinned upstream notices, lock inventory and build check. Draft root licence and proposed pricing policy remain outside the candidate pending review |

GitHub showed no Actions workflows or runs for the baseline. The release evidence uses local isolated test machines and real disposable PostgreSQL. Vercel lists three historic Production deployments on the original project. [SWDR branch history](https://github.com/kierantrestain/Swdr/branches) [Licensing PR #2](https://github.com/kierantrestain/Swdr/pull/2)
