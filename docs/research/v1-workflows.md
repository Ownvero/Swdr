# SWDR 1.0 workflow review

14 December 2026. The comparison starts at [Studio f999de0](https://github.com/kierantrestain/Swdr/tree/f999de01133de17a64e586ef2d178bcaf25572c0). This supplements the [original Studio audit](studio-workflows.md). No publisher application, private project, executable, sample screenplay or vendor artwork was retrieved for this review. The results distinguish public documentation from tests of SWDR itself.

## Engineering references

We cloned the four repositories into scratch space with `git clone --no-tags --depth=1`, read the following files and recorded the exact commit with `git rev-parse HEAD`. The pinned sources are research references. SWDR retains the packages and licence notices in its own dependency lock.

| Repository and revision | Author and licence | Use in SWDR |
| --- | --- | --- |
| [skills at dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf](https://github.com/mattpocock/skills/blob/dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf/skills/engineering/tdd/SKILL.md) | Matt Pocock · [MIT](https://github.com/mattpocock/skills/blob/dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf/LICENSE) | Exercise the behaviour a writer sees. Reproduce premature command execution on the previous application before changing the key handler. |
| [Astryx at b6a3c3c5d5433bc555fd358a2d5cd96a7673e7fa](https://github.com/meta/astryx/blob/b6a3c3c5d5433bc555fd358a2d5cd96a7673e7fa/packages/core/src/utils/ime.ts) | Meta Platforms · [MIT](https://github.com/meta/astryx/blob/b6a3c3c5d5433bc555fd358a2d5cd96a7673e7fa/LICENSE) | The upstream [IME design](https://github.com/meta/astryx/blob/b6a3c3c5d5433bc555fd358a2d5cd96a7673e7fa/IME_GUARD_DESIGN.md) explains why a key may carry code 229 while the browser still reports `isComposing=false`. Apply SWDR’s existing shared key guard to the command palette. The reviewed core package declares 0.7.25. SWDR uses 0.7.16. |
| [Unslop at 896748a3220f50b16070b065941d9abba9e9b4f3](https://github.com/heydamir/unslop/blob/896748a3220f50b16070b065941d9abba9e9b4f3/skills/unslop/SKILL.md) | [Damir Sokolovsky](https://heydamir.design/unslop) · [CC BY 4.0](https://github.com/heydamir/unslop/blob/896748a3220f50b16070b065941d9abba9e9b4f3/LICENSE) | Use the [visual checklist](https://github.com/heydamir/unslop/blob/896748a3220f50b16070b065941d9abba9e9b4f3/skills/unslop/references/signs.md) to review the existing library, compact writing rail and account controls. Preserve cover art, portraits, manuscript contrast and the single active destination. Keep sales language away from the page. |
| [REA at d126c5074c7623b5370fd77b6054607f8b5462c2](https://github.com/morluto/rea/blob/d126c5074c7623b5370fd77b6054607f8b5462c2/.agents/skills/reverse-engineer-anything/references/evidence-workflows.md) | morluto · [MIT](https://github.com/morluto/rea/blob/d126c5074c7623b5370fd77b6054607f8b5462c2/LICENSE) | Follow the [authorisation limits](https://github.com/morluto/rea/blob/d126c5074c7623b5370fd77b6054607f8b5462c2/DISCLAIMER.md) and [observation limits](https://github.com/morluto/rea/blob/d126c5074c7623b5370fd77b6054607f8b5462c2/docs/guides/web/browser-observation.md). Record public guide provenance and local browser observations separately. This review consulted the method only. No REA runtime evidence IDs were generated. |

## Publisher documentation and acceptance boundaries

Each of these nine HTML documents returned HTTP 200 on 14 December. We used signed-out HTTPS GET requests with `Accept: text/html`, followed redirects, extracted the public text without executing scripts and checked the passages against the SWDR code and tests. Publisher documentation can change. The hashes below identify the exact downloaded HTML for this observation. The vendor text is excluded from distribution.

| Document | Behaviour described | What to verify in SWDR |
| --- | --- | --- |
| [Final Draft shortcuts](https://kb.finaldraft.com/hc/en-us/articles/27977488282644-What-keyboard-shortcuts-can-I-use-in-Final-Draft) · [Revision Mode](https://kb.finaldraft.com/hc/en-us/articles/27813588722708-How-do-I-use-Revision-Mode) | Number shortcuts select elements. Tab can complete a heading component. Deletions can leave a line marked as revised. | Check [0–9, text, selection and undo](../../tests/shortcuts.spec.ts). Verify deletion marks separately in actual vendor files and print. |
| [WriterDuet collaborator changes](https://www.writerduet.com/article/108-review-accept-collaborator-changes) | The reviewer can narrow the proposed changes by author, time or revision set and step through them before accepting. | Compare drafts and verify that navigating a change never commits it. SWDR’s [team edit reconciliation](../../tests/team-editor.test.ts) covers a separate concern from editorial review by author. |
| [Fade In features](https://www.fadeinpro.com/page.pl?content=features) | Heading components have separate completion lists. Revision work includes locks and omitted scenes. | Test [SmartType and editing](../../tests/writing.spec.ts) and inspect the next issued page when a locked scene changes. |
| [Arc Studio story development](https://www.arcstudiopro.com/features/story-development) · [Plot Board](https://help.arcstudiopro.com/guides/the-plot-board-outlining) | Beat organisation can include characters, locations, storylines and a season outline. Beats can link to scenes. | Reorder linked beats, then follow the original scene identity and restore the prior order in the [beat board journey](../../tests/beat-plan.spec.ts). |
| [Celtx breakdown](https://support.celtx.com/hc/en-us/articles/216581678-Breakdown) | Removing an inline tag and removing a breakdown asset have different production consequences. Automatic character tagging can recreate removed entries. | Revise the source passage and inspect [breakdown decisions](../../tests/production-breakdown.test.ts) alongside the issued document. |
| [Highland Pro](https://quoteunquoteapps.com/highland-pro/) | The navigator separates scenes, notes and synopses. A writer can keep fragments outside the draft and work in focus mode. | Keep the selection and manuscript intact across shortcuts, switching sections and cancelling search. A composition confirmation in command search must leave the writer in that input. |
| [Scrivener overview](https://www.literatureandlatte.com/scrivener/overview) | Organising index cards can move manuscript sections. Snapshots provide a comparison before a rewrite. | Verify [episode and folder order](../../tests/organize.spec.ts). In SWDR a beat move and applying an order to pages are separate decisions. Check the recoverable draft before the second decision. |

Published workflow descriptions supply acceptance questions. They cannot establish binary compatibility, editorial equivalence, physical keyboard delivery, a licensed test corpus or vendor approval.

### SHA-256 of retrieved HTML

```text
936e5455a6eef05f36a04db66b1f47c866de03e5bfc459a4f0c733636ef56717  Final-Draft
1bd0e9d85c59581980291fccf08549f5f36b4d00cfa560ff135da7b4157b191a  Revisions
2b93875e4bb33674971965106cf157d5ed7985d21ed33971f6ab2c4220198d84  WriterDuet
47ab0d90d810fb2fea714577244d9027eff21448f9381d6e4214fc3b431b781b  Fade-In
03f027a92b0982785bdb0c52314beaed6d3b88ffc1af15792dac85bb47c2b574  Arc-Studio
0067837eaaef39c8ebea82e55317b2b6296d5035f69a41afefdf3052c556c8d6  Plot-Board
f31f1ae1e013a68610d20f8f233214f1f2c250e293e53accd8b930f41ac36cb0  Celtx
a3ae7d91a9d9f4ae4217e9954507e30830234e5ef57de072d769f8f7e034a0f3  Highland-Pro
d313808d328e15e623563d054c731eec3b11d4fbbecad4bb7b09ad2593f06463  Scrivener
```

## Visual review of the retained comparisons

The [dark library](../release-evidence/studio/views/dark-01-home.webp) puts the current project and S1E04 resume action against the darker portion of the coastal cover. The four sample thumbnails repeat that coastline, so the title and format must still identify each project without depending on hue. The [light editor](../release-evidence/studio/views/light-06-write.webp) places save state beside page and word counts, freeing the toolbar row for Export. At reduced widths, keep access to Export and to the active episode even when controls wrap. Neither comparison demonstrates the final tier screens or a physical zoom test. The prior £99 copy in the historical library image is historical evidence only.
