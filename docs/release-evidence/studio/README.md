# Studio review · 12 December 2026

Compare the audited release `df41684` on the left with the studio work on the right. These are Chromium screenshots of synthetic projects taken during integration. The major tour starts at `897202e`. Follow-up captures include scope, responsive and contrast changes through `6bd8f70`. These images illustrate the workflow at capture time. They do not certify the final binary. The private visual review ZIP contains 47 pairs per theme at their original resolution. Extract it and open `index.html` locally. Use the arrow keys to move between views.

[Browser outcomes](browsers.json) · [Accessibility samples](accessibility.json) · [Installed app](installed.json) · [Performance](../../../PERFORMANCE_REPORT.md) · [Network scale](../../network-benchmark.md) · [Historical browser failures](../../browser-recovery.md)

## Visual review

The review used the prompts for colour, typography, layout, spacing, hierarchy, detail, iconography, imagery, copy and motion in [Unslop by Damir Sokolovsky, CC BY 4.0](https://github.com/heydamir/unslop/tree/896748a3220f50b16070b065941d9abba9e9b4f3/skills/unslop). The observations and changes below are specific to SWDR. Screen captures disabled animations. They establish still layout only.

| Compare | What to inspect |
| --- | --- |
| [First use](views/light-00-start.webp) · [Project library](views/dark-01-home.webp) | A first scene or a return to the last script leads the page. The illustrated covers come from local geometric drawings. Recognisable project art helps distinguish drafts without adding external media. |
| [Write](views/light-06-write.webp) | The page remains warm paper. Controls use the theme surface. Inspect the opening page, line length, active element and save state. The composition preserves the manuscript’s margins when the project list folds away. |
| [Outline](views/dark-07-outline.webp) | Check the beat’s scene reference and planning controls. Reordering pages is a separate reviewed operation. |
| [Overview](views/light-08-story.webp) | The opening view puts the selected scope, characters and evidence above the fold. The graph is available under Relationships. The author can inspect the linked scene before accepting a claim. |
| [Characters](views/light-08-characters.webp) · [Phone](views/light-19-cast.webp) | Portraits carry a consistent identity. The phone revision fits two faces across the gallery. Scrolling the tabs horizontally keeps long workspace names readable. |
| [Dossier](views/dark-08-dossier.webp) | Biography, evidence, knowledge, arc and notes are separate destinations. Audience mode hides private casting and writer notes. A chart had nested interactive targets. It now uses distinct focus targets. |
| [Relationships](views/dark-08-relationship-web.webp) | The portrait neighbourhood, view controls and history share a selection. Use the list or focus a role when captions are too dense. |
| [Timeline](views/light-08-event-ledger.webp) | Inspect the difference between chronology and disclosure. A selected entry exposes its source. Dense storylines still require scrolling. |
| [Timed AV](views/dark-23-av.webp) | The former fixed paper colour made dark-mode cue text almost invisible. Matching the timed table to the surrounding surface fixed the problem in both appearances. |

![Series Intelligence before and after](views/light-08-story.webp)

The original tours also cover Creator studio, project pulse, pitch, media, search, production, imports, account entry and keyboard help. Schedule, reports and shot lists retain the existing data views inside the simplified shell. The visual review does not establish feature parity with commercial tools or independent usability testing.

## Checks and limits

- 28 desktop axe-core 4.11.1 samples across light and dark themes reported no violations of the sampled WCAG 2.0 and 2.1 A and AA rules after fixes. The earlier chart and project-row findings remain in the receipt. The manual AV review added two scans to the original 26.
- 48 checks found no document-wide horizontal overflow. Viewports were 1440 × 900, 390 × 844 and 720 × 450. The half-width check is a reflow approximation. It says nothing about real OS magnification. Internal scrolling is intentional on maps, tables and narrow tabs.
- The [standalone window](installed.png) was launched in a temporary Linux Chromium profile. It shows the same selected text after Ctrl+9, undo and redo. [Host limits and alternatives](../../../SHORTCUT_GUIDE.md) apply.
- Manual reading order in screen readers, true browser zoom, reduced motion, keyboard hardware and visual acceptance by working writers remain open. [Acceptance matrix](../../../ACCEPTANCE_MATRIX.md)
