# Workflow evidence for the SWDR studio candidate

12 December 2026 · [Audited SWDR baseline](https://github.com/kierantrestain/Swdr/tree/df41684568cb0081b2b9d9b3220acca30f30188b)

## Decisions for the writer

These are publisher-documented behaviours. The last column proposes acceptance checks for SWDR. Each source label links to the document inspected.

| Source | What the writer does | SWDR check |
| --- | --- | --- |
| [Final Draft](https://kb.finaldraft.com/hc/en-us/articles/27977488282644-What-keyboard-shortcuts-can-I-use-in-Final-Draft) · [Revisions](https://kb.finaldraft.com/hc/en-us/articles/27813588722708-How-do-I-use-Revision-Mode) | Select elements with Command or Control and 0–9. Return keeps General, takes Cast List to Action and takes Character or Parenthetical to Dialogue. Tab accepts a completion. Revision marks flag deletions too. | Exercise all ten mappings on selected text. Keep Note available separately. Measure the hosts that deliver each key. Check the printed mark after deleting a line. |
| [WriterDuet](https://www.writerduet.com/article/108-review-accept-collaborator-changes) | Filter revisions by writer, date or category. Step through edits without deciding, accept or reject, then undo a decision. | Stepping through proposed edits must leave both the draft and review state unchanged. Undo one accepted suggestion without changing its neighbours. |
| [Arc Studio](https://www.arcstudiopro.com/features/story-development) · [Plot Board](https://help.arcstudiopro.com/guides/the-plot-board-outlining) | Tag beats with character, location and storyline. Move a sequence together. Refer to notes while writing each episode from the season outline. | Move beats, reopen the episode and follow a linked scene. The destination should retain its original identity even after renumbering. |
| [Fade In](https://www.fadeinpro.com/page.pl?content=features) | Rebuild name and location completions. Use separate lists for scene intros and times. Lock pages and omit scenes during revisions. | Accepting a time must leave the location intact. Avoid suggesting characters first introduced beyond a selected audience cutoff. Keep locked labels through a revision. |
| [Highland Pro](https://quoteunquoteapps.com/highland-pro/) | Navigate sections, scenes, synopses and notes. Set a timed writing sprint or a word target. Keep snippets outside the manuscript. | Returning from a note or ending a focused session should preserve the caret, text and scroll position. |
| [Scrivener](https://www.literatureandlatte.com/scrivener/overview) | Moving a corkboard card changes manuscript order. Take a section snapshot before rewriting and compare later. | Distinguish planning moves from changes to pages. Preview the affected scenes, preserve a recoverable version and verify the restored text. |
| [Plottr](https://plottr.com/features/) | Stack scenes inside beats, zoom and filter parallel plotlines, maintain character images and searchable attributes. | Filter to a character, follow a beat to the scene, then clear the filter. Keep portrait identity and ordering stable. |
| [StudioBinder](https://support.studiobinder.com/en/articles/12023533-how-to-sync-a-revised-script) | Compare and name a new revision before syncing. Changed scene numbers or sluglines can replace linked production content. The guide describes rollback. | Rename a heading after scheduling it. Show the stale breakdown against the prior version and retain reviewed shot and schedule decisions. |
| [Celtx](https://support.celtx.com/hc/en-us/articles/216581678-Breakdown) | Tag a passage to create a catalogue asset for production. Automatic tagging can restore deliberately removed characters after an edit. | Reopen a revised scene and verify that an explicitly dismissed suggestion stays dismissed unless its evidence changes. |

## Where SWDR needed work

The following observations use the baseline source. They are independent of the vendors’ claims.

- [Element definitions](https://github.com/kierantrestain/Swdr/blob/df41684568cb0081b2b9d9b3220acca30f30188b/src/writing/pm/elements.ts#L24-L42) and [shortcut help](https://github.com/kierantrestain/Swdr/blob/df41684568cb0081b2b9d9b3220acca30f30188b/src/shell/shortcuts.ts#L46-L59) duplicated nine mappings, omitted General and used 8 for Note. Generate help, labels and handlers from one registry. [The editor](https://github.com/kierantrestain/Swdr/blob/df41684568cb0081b2b9d9b3220acca30f30188b/src/writing/editor.tsx#L118) built completions from the current document. Project-wide suggestions need the same scope rules as search.
- [The whole-cast layout](https://github.com/kierantrestain/Swdr/blob/df41684568cb0081b2b9d9b3220acca30f30188b/src/story/RelationshipWeb.tsx#L241-L246) placed every role on one ellipse. At native 960 × 600, sampling 100 equally spaced angles on radii 368 and 206 gave adjacent centre distances of 12.96–23.11 pixels. **All 100 adjacent pairs** fall inside the 48-pixel avatar diameter for equal-height labels. This geometric calculation excludes text collisions. Test readable node bounds at normal zoom and offer a list for dense casts.
- [Production lookup](https://github.com/kierantrestain/Swdr/blob/df41684568cb0081b2b9d9b3220acca30f30188b/src/story/series-analysis.ts#L686-L716) returned the first name or role match across plans and could use its headshot. A shared alias or a later recast could change whose face appeared. Require an explicit role assignment with a permitted image and a reveal boundary.

## Independent interchange checks

Read the [afterwriting-labs test fixtures](https://github.com/ifrost/afterwriting-labs/tree/f1912c08d0905bac42e1805830a1e72f98b88c2f/test/data/screenplays/fdx) directly at the pinned commit. For each of `header_note`, `note` and `synopsis`, run `readImport` on both file extensions, compare decoded source bytes with the input, export to the same format and reimport. Only the six short test inputs were used. They do not establish compatibility with a specific commercial editor version.

| Baseline sample | Observed outcome |
| --- | --- |
| All six | All original byte streams were recoverable from the import source. |
| Three FDX | The typed heading or action survived. Both nested ScriptNote values and the SceneProperties synopsis disappeared from the editable copy without a warning. All three were absent on reimport. |
| Three Fountain | Text survived reimport. The heading note became a note, an inline note stayed in action text and the synopsis became a review note with a warning. |

**Candidate retest.** With `src/interchange/screenplay.ts` at Git blob `6a1265a97998429f122dc423f61b68200a38fa0c`, warnings for the affected FDX metadata rose from **0/3 to 3/3**. The editor directs writers to the original file. The three fields still do not survive editable FDX export. All six original files remained byte-identical and the Fountain results were unchanged.

## Method and rights

Used [REA 7.1.0](https://github.com/morluto/rea/tree/57fb885602b99388366fd3a55d2c0dbf3ac12ac3) from the external npm cache, [MIT](https://github.com/morluto/rea/blob/57fb885602b99388366fd3a55d2c0dbf3ac12ac3/LICENSE). Also inspected the observed [main ref](https://github.com/morluto/rea/tree/4acbc17e9058441e635265adefe10b968f2d8fe8), whose manifest reported 7.0.0. Followed the [authorisation limits](https://github.com/morluto/rea/blob/57fb885602b99388366fd3a55d2c0dbf3ac12ac3/DISCLAIMER.md), [evidence guidance](https://github.com/morluto/rea/blob/57fb885602b99388366fd3a55d2c0dbf3ac12ac3/.agents/skills/reverse-engineer-anything/references/evidence-workflows.md) and [passive browser workflow](https://github.com/morluto/rea/blob/57fb885602b99388366fd3a55d2c0dbf3ac12ac3/docs/guides/web/browser-observation.md).

Each primary guide above returned HTTP 200 in a fresh, signed-out Chromium 156.0.8078.79 context. Loaded only the public document and blocked subresources. Used loopback-only `list-browser-targets` with the exact origin, then `inspect-web-page --include-accessibility-text --observation-ms 100` for that target. Checked the relevant accessible text against the public page. StudioBinder initially returned 406 and succeeded with an explicit HTML Accept header. The additional Final Draft revision and Arc Plot Board guides were read as public HTML.

These IDs identify filtered, session-local REA observations. No vendor bundles, screenshots, credentials or source code are distributed. Attach-time coverage excludes earlier activity. No signed-in editor, paid application, physical keyboard or comparative speed was tested here.

| Publisher | REA evidence ID |
| --- | --- |
| Final Draft | `ev_4c88a8fb5cc8e5a9a06e152db82bfa68f21b14f8913e9d7214c8e10b4cc41ea1` |
| WriterDuet | `ev_c9be7d8d8c3b4c4a841d3fb16aa903d22f7faa94a12bff9cb0520d69b5041201` |
| Arc Studio | `ev_9229bf5311045456696ae67c5e99f25465d9eee191577a6231c577e52a378afb` |
| Fade In | `ev_f52670ea690ab18ebbf3dc648604650dc5d2f8dc5ea72975a2f14a3da0e7ea57` |
| Highland | `ev_8be9d5a43c451221d2a571efa1985fd42001174ca8b7119461ed84cd12494dd2` |
| Scrivener | `ev_0a7f35a1ae53707a22e51de42c262e80eb3a80174eadae75f5d2d9ff0b311605` |
| Plottr | `ev_68923b17a1bb35cf4949c6ce5fd0f9cc9b42305fd2bbe9cbee6aa8adea16c983` |
| StudioBinder | `ev_01fa911a2fb749dbc9a78798c48f1719e74fd0f93095cfbbe28537d1be71940a` |
| Celtx | `ev_adfd21be36a0aa3d634bfc10407e93883448646524e458b9fae1e7f540da986c` |

### Implementation references

- **afterwriting-labs** at `f1912c08d0905bac42e1805830a1e72f98b88c2f` uses [MIT](https://github.com/ifrost/afterwriting-labs/blob/f1912c08d0905bac42e1805830a1e72f98b88c2f/README.md#license-mit). Its [terms](https://github.com/ifrost/afterwriting-labs/blob/f1912c08d0905bac42e1805830a1e72f98b88c2f/terms.html#L38-L41) exclude sample scripts from that assurance. The [FDX converter](https://github.com/ifrost/afterwriting-labs/blob/f1912c08d0905bac42e1805830a1e72f98b88c2f/js/utils/converters/finaldraft.js#L8-L58) handles nested notes and synopses separately. The [line splitter](https://github.com/ifrost/afterwriting-labs/blob/f1912c08d0905bac42e1805830a1e72f98b88c2f/js/utils/liner.js#L99-L145) handles continuations at layout time. Test long dual speeches and existing continuation suffixes without changing draft text.
- **Storyboarder** at `8b81a25c71d5f7ca46e8d5b8e3d4f7b3968f95c2` distinguishes [display order and scene ID](https://github.com/wonderunit/storyboarder/blob/8b81a25c71d5f7ca46e8d5b8e3d4f7b3968f95c2/src/js/fountain-data-parser.js#L225-L226). Its [tests](https://github.com/wonderunit/storyboarder/blob/8b81a25c71d5f7ca46e8d5b8e3d4f7b3968f95c2/test/importers/fountain-scene-id-util.test.js) repeat ID insertion on LF and CRLF input. Apply the same idempotence requirement to SWDR reimports while retaining the original file. The [README](https://github.com/wonderunit/storyboarder/blob/8b81a25c71d5f7ca46e8d5b8e3d4f7b3968f95c2/README.md#notes-on-open-source-license) links to a [policy discussion](https://wonderunit.com/thoughts-on-free-and-open-source/). The [installer EULA](https://github.com/wonderunit/storyboarder/blob/8b81a25c71d5f7ca46e8d5b8e3d4f7b3968f95c2/build/license_en.txt) restricts redistribution. No permissive grant was established. This review used only public source observations.
