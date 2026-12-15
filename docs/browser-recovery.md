# Browser recovery evidence · 12 December 2026

The earlier [release record](release-evidence/browser.json) still records seven failures. I reproduced each one using an isolated build of `df41684568cb0081b2b9d9b3220acca30f30188b`, the release lockfile, Node 24.22.3 and Playwright 1.60.0 on Linux x64. The table compares that build before and after changing the test fixtures. The original application binaries, production session policy, service worker and navigation code stayed the same for this comparison.

| Defect and engine | Observed failure | Change and result |
| --- | --- | --- |
| D-19 · Firefox 150.0.2 | After choosing S1E03 in Story, opening the S1E04 script and reloading, Back opened the project. A history probe showed that Playwright's Firefox reload added an empty document, increased the history length from 4 to 5 and cleared the app depth. Blocking workers made no difference. | Calling the page's native `location.reload()` retained length 4 and depth 3. The [test](../tests/story.spec.ts) now checks restoration of both values and waits for the manuscript. The later dialogue stayed out of search and Back returned to S1E03. Passed. |
| D-20 · Firefox 150.0.2 | Request interception combined with offline emulation raised `NS_ERROR_OFFLINE`. | The [offline test](../tests/offline.spec.ts) loads the built app on an isolated loopback listener, verifies the cache, stops that listener and verifies an uncached fetch fails. It reloads the original scene, types a new sentence offline, waits for persistence and reloads a second time. Passed. |
| D-20 · WebKit 26.4 | The simulated offline navigation failed with an internal error even with routing disabled. A stopped origin produced a connection refusal on the probe and a 200 worker response on navigation. | The same two real-outage reloads and the offline edit passed. Chromium and Firefox also passed. The WebKit emulation switch itself still fails. |
| D-21 · WebKit 26.4 · AI, accounts and co-writing | In each HTTP trace, sign-up returned 200 with a Secure session cookie. Subsequent list, project creation or AI model requests omitted the session and returned 401. | The [team fixture](../tests/support/team-server.ts) serves the app and the real API on HTTPS using an ephemeral loopback certificate. Only these browser contexts trust the test certificate. All three flows passed with disposable PostgreSQL. The model stream comes from a local stand-in. |
| D-21 · WebKit 26.4 · sign-out | Both logout calls hit the static server and returned 404 after worker activation. | The [mock-only test](../tests/team-signout.spec.ts) blocks service workers so Playwright owns the mocked route. It still checks pending draft preservation, the failed logout, confirmed logout and exact request count. Passed. |

## Product issues found during verification

- **Stale save confirmation.** In Chromium and Firefox, interrupting a team writer's API, typing a sentence and immediately reopening after “Saved locally · Offline” could lose the sentence. ProseMirror was coalescing edits for 260 ms while the indicator still described the previous document. The editor now marks a burst as pending immediately, submits it when backgrounded and allows team sync to collect pending text before applying a remote response. Both the local and team status indicators show the pending interval. The [co-writing test](../tests/team-live.spec.ts) checks the entire merged dialogue, takes only the writer's API offline, edits the line, closes that tab, reopens it from IndexedDB, verifies the online owner still has the prior text, then restores transport and checks the exact line in both profiles. A process killed while the indicator still says “Saving” can lose uncommitted input.
- **Invitation clipboard.** Chromium 148 headless denied an active, focused clipboard write while permission was in the prompt state. The previous button gave no feedback. SWDR now selects the link and shows a manual-copy instruction on failure. The [account test](../tests/team-accounts.spec.ts) denies permission, checks focus and selection, permits writing for this test origin, checks the confirmation, then pastes through the native keyboard shortcut without granting clipboard read access.
- **Navigation during team requests.** A WebKit fault during an interrupted reload pointed to an outgoing save. The recovery test now closes and recreates the tab against the same browser profile. The team tests also avoid navigating twice to the same home page while the session request is in flight. Browser errors still fail these tests.

## Co-writing stress check

A follow-up exposed an additional race under contention. When a poll forced the editor to send a partial word, a server acknowledgement could replace the document and move the caret during typing. The first nine-case sweep passed 7 cases. Firefox and WebKit both failed the simultaneous-edit assertion, with valid HTTP responses containing fragments of the line. The fix keeps normal polling from replacing a pending burst and waits to reconcile an in-flight save until the editor submits those words. Both writers now type long enough to span an 800 ms poll. The three-engine co-writing rerun passed, including offline tab recovery and automatic resynchronisation.

Identical server acknowledgements keep the live ProseMirror state. Single-element text changes map selection and local history through a transaction without recording a collaborator's typing as a local edit. A structural change still needs a full document refresh. [Two deterministic tests](../tests/team-editor.test.ts) exercise the caret, undo, repeated text and structural fallback.

The final isolated repeat with this mapping passed the co-writing scenario in Chromium (26.5 s), Firefox (24.5 s) and WebKit (28.8 s). The WebKit run printed one generic pool connection warning near the end. The browser reported no uncaught errors and both profiles showed the expected full line. These results concern the release baseline plus the recovery changes, with final integrated totals tracked separately.

## Team permissions during repeated saves

An integrated Chromium run exposed a regression after the acknowledgement change. When a writer became a viewer and the script stayed identical, ProseMirror retained its cached editable state. The server continued to reject writes. The editor now refreshes editability independently of document changes and blocks local document transactions while read-only.

The [account test](../tests/team-accounts.spec.ts) attempts typing after a downgrade, checks the server's 403, restores editing, takes the writer offline, changes the role again with a sentence pending, and checks both copies after reconnection. The allowed local edit remains available for copying while the team draft stays unchanged. The server sends the writer's current read projection on a refused save only after verifying membership. The client discards superseded operations. A narrower grant retains changed scripts that remain in scope and withdraws the rest. Complete revocation removes the cached draft, including unsynced edits. [Access tests](../tests/team-access.test.ts) cover these projection boundaries and isolation between accounts.

## Reproduce

Use Node 22 or newer, OpenSSL with `req -addext`, the pinned browsers and their Linux libraries. The tests generate a one-day certificate in memory, start servers on loopback and create temporary PostgreSQL clusters. Leave `SWDR_TEST_DATABASE_URL` unset. Use a local build for the worker and API tests, including when using an external preview for other tests.

```sh
npm ci
npx playwright install chromium firefox webkit
npm run build
SWDR_BROWSER_MATRIX=1 npx playwright test --workers=1 --fail-on-flaky-tests \
  --grep='the AI partner streams|reopens a saved screenplay|keeps the explicit reveal cutoff|owner signs up|two writers see|team sign-out preserves'
```

On this machine the missing WebKit libraries were loaded locally from SHA-256 checked Debian 13 packages. The package index matched the signed Debian release. The host check searches the system linker cache for GLES, so this run used `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1` after testing direct library loading and WebKit launch. The web engine run does not cover Safari on physical Apple hardware. The local tests do not establish hosted database availability or access to any paid provider. Avoid sharing unredacted browser traces because they may include test credentials, invitations and session cookies.
