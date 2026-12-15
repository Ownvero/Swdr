# SWDR keyboard guide

Place the caret in **Write**. Hold **Command** on Mac or **Ctrl** on Windows and Linux, then press the number. A change formats the current paragraph and keeps its text, selection and history. Undo reverses a format change.

| Element | Mac | Windows and Linux |
| --- | --- | --- |
| General | ⌘0 | Ctrl+0 |
| Scene heading | ⌘1 | Ctrl+1 |
| Action | ⌘2 | Ctrl+2 |
| Character | ⌘3 | Ctrl+3 |
| Parenthetical | ⌘4 | Ctrl+4 |
| Dialogue | ⌘5 | Ctrl+5 |
| Transition | ⌘6 | Ctrl+6 |
| Shot | ⌘7 | Ctrl+7 |
| Cast List | ⌘8 | Ctrl+8 |
| New Act | ⌘9 | Ctrl+9 |
| Note | ⌘⇧8 | Ctrl+Shift+8 |

**When the browser takes the shortcut**, press **F2** in the manuscript and then the number. You can also use the element menu at the left of the toolbar, or search for “Format as” in the command palette. On some laptops, F2 needs the Fn key.

General keeps free text in the body margins and continues on Enter. Cast List uses the full text width and returns to Action. New Act retains the existing Act data and starts a scene on Enter. Notes remain private to your draft in print, Word and Final Draft output. They are included in plain text, Fountain and project archives.

## While writing

| Action | Mac | Windows and Linux |
| --- | --- | --- |
| Element menu | ⌘E or F2 | Ctrl+E or F2 |
| Save pending local edits | ⌘S | Ctrl+S |
| Undo / redo | ⌘Z / ⌘⇧Z | Ctrl+Z / Ctrl+Shift+Z or Ctrl+Y |
| Find / replace | ⌘F / ⌘⌥F | Ctrl+F / Ctrl+H |
| Bold / italic / underline | ⌘B / ⌘I / ⌘U | Ctrl+B / Ctrl+I / Ctrl+U |
| Comment on selected words | ⌘⌥M | Ctrl+Alt+M |
| Previous / next alternate | ⌘⌥↑ / ⌘⌥↓ | Ctrl+Alt+↑ / Ctrl+Alt+↓ |
| Focus mode | ⌘⇧F | Ctrl+Shift+F |
| Print | ⌘P | Ctrl+P |
| Choose export format | ⌘⇧E | Ctrl+Shift+E |
| Command palette | ⌘K | Ctrl+K |
| Move between toolbar and manuscript | F6 | F6 |

- **Enter** after a character name or a parenthetical starts dialogue. **Tab** after a name also starts dialogue. On a blank Character line, Tab selects Transition. Tab after Action starts a character cue. **Shift+Tab** returns to the prior element type.
- When suggestions appear, **↑** and **↓** select a suggestion, **Enter** or **Tab** accepts it and **Esc** dismisses it. Esc also closes Find or exits Focus.
- Open the **zoom percentage** menu for continuous or paginated view, typewriter scrolling, full screen where available, and print. On phones, look in the footer.
- In Find, choose **Aa** for case-sensitive matches or **ab** for whole words. Enter and Shift+Enter step through matches. Replacing all matching passages makes one undoable edit.
- SWDR saves automatically. The save shortcut flushes pending text to the existing local save queue. Check the footer for the result. Team synchronisation remains a separate operation.

## Personalise the keyboard

Choose **Keyboard shortcuts** or press **?** outside an input. In **Change shortcuts**, choose a key combination and press a new one with Command or Ctrl. A conflict message identifies an existing assignment. Esc cancels recording. **Reset to defaults** restores the selected settings page. In **Element transitions**, select the current element and change what follows Enter, a blank Enter, Tab or Shift+Tab.

Preferences stay on this device. The previous release used fixed element shortcuts. The old Command+Option or Ctrl+Alt number combinations remain secondary bindings while defaults are active. The old 8 combination still selects Note. Recognised entries from `swdr.shortcuts.v1` are read without modifying the original key. Invalid and conflicting entries fall back to defaults. New preferences use `swdr.shortcuts.v2`.

## Formats and host support

SWDR archives retain General, Cast List, Act, Note and custom FDX paragraph names. FDX and Word preserve the new paragraph types. Unrecognised FDX paragraphs use General with the source type retained for FDX export. Fountain uses a nonprinting SWDR comment before forced action for General, Cast List, Shot and nonstandard act titles. Third-party tools may show these as Action or remove those comments. Keep a project archive for complete records.

An installed standalone window avoids tab-strip controls on some hosts. In full screen, supported browsers may ask permission to deliver the number row through Keyboard Lock. Leaving full screen releases the request. Browser, operating-system, accessibility and input-method reservations can still win. The app accepts physical number-row positions on layouts that put symbols there and leaves composing, dead-key and AltGraph events alone.

Physical Mac and Windows checks remain a release requirement. In both a browser and an installed window, try all ten digits and Note with a backwards selection, test non-US layouts and IME composition, and verify undo, save, F2 and remapping. Record any host action that takes precedence. Linux browser automation and simulated event tests cannot establish these outcomes on another host.

The default element map and Return behaviours follow the [official Final Draft keyboard reference](https://kb.finaldraft.com/hc/en-us/articles/27977488282644-What-keyboard-shortcuts-can-I-use-in-Final-Draft). See [the SWDR command registry](src/writing/commands.ts) and [screenplay element definitions](src/writing/pm/elements.ts).

## Installed check on 12 December 2026

The portable ZIP runs on loopback with Node 22 or newer. Extract it and start `node launch.mjs`. Use **Install** in Chrome or Edge where available. Keep the same profile and local address to retain your local workspace.

In a temporary Linux Chromium 156 profile, an automated installation launched a standalone window. All ten Ctrl-number commands retained the selected text and underlying manuscript. Undo, redo, saving and a subsequent offline reload succeeded. [Test receipt](docs/release-evidence/studio/installed.json) · [Window capture](docs/release-evidence/studio/installed.png). This test used Playwright input in a virtual X11 display. Physical keyboard delivery, browser reservations, screen readers and Mac and Windows installations remain unverified.

## Private 1.0.0 check on 14 December 2026

The [portable Linux installation](docs/release-evidence/v1/installed.json) used a fresh Chrome for Testing 148 profile on Xvfb. The ten Ctrl-digit actions preserved the selected text. Undo, redo and two reloads with the launcher stopped passed. X11 browser zoom reached a device pixel ratio of 2 and a 716 × 464 layout viewport, then returned to 1432 × 928 with no page-width overflow. The browser shortcut for zoom and the editor's element commands depend on focus. F2 and the element menu remain alternatives.

[IME and navigation evidence](docs/research/v1-navigation.md) distinguishes injected composition from native input methods. Physical Mac, Windows, international keyboard and screen-reader review is still required.
