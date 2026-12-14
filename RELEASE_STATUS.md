# SWDR 1.0.0 · Local release candidate

14 December 2026 • **Internal review only** • [Application commit](https://github.com/kierantrestain/Swdr/commit/6f6159d2da4d51c4a2b6e19ca1ce2a8b19f0f2bf) • [Branch](https://github.com/kierantrestain/Swdr/tree/codex/swdr-story-studio-rc)

| Decision | Status | Basis |
| --- | --- | --- |
| ENGINEERING VERIFIED | PARTIAL | 219/219 local tests. 209/210 on the broad three-engine run. The Firefox graph check passed six cross-engine repetitions after strengthening its setup. Further device, performance and service work remains. |
| READY FOR INTERNAL TESTING | VERIFIED | The two local archives, four samples, 188-image gallery, rollback receipts, checksums and founder scenarios are ready for authorised review. Use synthetic or backed-up local work. |
| READY FOR LOCAL RELEASE | BLOCKED | Typing, hardware, accessibility, vendor interchange, owner review and distribution rights must clear before broad local distribution. |
| COMMERCIAL RELEASE APPROVED | BLOCKED | No approval of licence terms, price or sale. No live Stripe, hosted workspace, email, provider or connector acceptance. |

## Start here

Use the [installation guide](INSTALLATION_GUIDE.md) with the portable ZIP. Keep the same loopback origin and browser profile. Follow the [founder scenarios](INTERNAL_TESTING_GUIDE.md). For private engineering checks use the [acceptance matrix](ACCEPTANCE_MATRIX.md), [security report](SECURITY_REPORT.md) and [release evidence](docs/release-evidence/v1/README.md).

Free works with local projects and requires no account. Try Pro tools on separate sample copies. Existing unmarked Studio databases keep local access. The packaged edition has no payment service, licence activation keys or hosted database. Only the separate local verifier uses a temporary signing key and a disposable Pro grant. £99 once is a proposal for software only. Hosted storage, model use and collaboration services require separate operating decisions.

## Before any promotion

1. Resolve [open defects](DEFECT_REGISTER.md), including the [typing target](PERFORMANCE_REPORT.md), physical international and assistive input, installed Windows and macOS, print and native interchange checks. Obtain founder acceptance on representative projects.
2. Review [ownership and obligations](LICENCE_REGISTER.md). Approve price, prior access policy, activation and renewal duration, key custody, refunds, service allowances, privacy, data retention and support. Do not activate live checkout on the strength of a local test.
3. Use the [dedicated preview runbook](docs/release-runbook.md) only with separate infrastructure. Complete account, migration, collaboration, mail, backup, recovery, connector, AI and Stripe sandbox checks with separate credentials.
4. Rebuild and recheck any provider-enabled candidate. Record a separate explicit release decision. This work leaves protected branches, production aliases, live pricing and customer databases unchanged.

[Build and packaging](FINAL_BUILD_REPORT.md) · [Requirement decisions](FEATURE_REGISTER.md) · [Continuation](BUILD_PROGRESS.md) · [File digests](SHA256SUMS)

---

# SWDR 1.0.0-rc.2 · 12 December 2026

**Ready for private review. Production remains blocked.** The branch `codex/swdr-story-studio-rc` starts from [the audited release](https://github.com/kierantrestain/Swdr/commit/df41684568cb0081b2b9d9b3220acca30f30188b). Packages use [6bd8f707603b0d31a0153b16a611707c1c56de21](https://github.com/kierantrestain/Swdr/commit/6bd8f707603b0d31a0153b16a611707c1c56de21). Later register and evidence commits leave the application unchanged. The PR targets `release/swdr-v1.0.0`. Main and production were left alone. No new licence terms, service purchase, payments or public distribution.

## Review path

1. Open the sample library and resume **The North Shore**. Select text in Write, press Ctrl or Command with a number and undo it. Try F2 followed by a number if the browser took the shortcut.
2. Open Series Intelligence. Set Audience to S1E04 and inspect a character, a relationship change and the timeline. Follow a line back to the manuscript. Return to Writer for private fields and full-project operations.
3. Move linked beats in Outline. Inspect the order before applying an eligible change. Check production records after revising a scene.
4. Export a native project and a separate encrypted backup. Verify restoration in a fresh profile. Preserve the original browser data until the restored copy is checked.

[Visual comparisons](docs/release-evidence/studio/README.md) · [Keyboard guide](SHORTCUT_GUIDE.md) · [Feature register](FEATURE_REGISTER.md) · [Defect register](DEFECT_REGISTER.md) · [Acceptance and commands](ACCEPTANCE_MATRIX.md) · [Performance](PERFORMANCE_REPORT.md) · [Change log](CHANGELOG.md) · [Workflow research](docs/research/studio-workflows.md)

## Delivery

The private review handoff contains the following files. Build the application packages with `npm ci`, `npm run build` and `npm run package:release`. The ZIP inventories include the offline shell, manifest and dependency notices. Both packages verify all 97 web files against the build. Verify the archives against the [checksums](docs/release-evidence/studio/SHA256SUMS.txt). The gallery is a separate review artifact.

| Package | How to use |
| --- | --- |
| `swdr-1.0.0-rc.2-web.zip` | Extract at the root of a private HTTPS or loopback server. Apply the bundled route and worker instructions. |
| `swdr-1.0.0-rc.2-portable-pwa.zip` | Extract, use Node 22+ and run `node launch.mjs`. Open [the loopback address](http://127.0.0.1:17444/), then use Install in a compatible browser. Launchers are included for Windows, macOS and Linux. |
| `swdr-1.0.0-rc.2-visual-review.zip` | Extract the entire directory and open `index.html`. Compare 47 views in both themes, 188 original screenshots. |

These builds are client-side applications. The account, AI gateway, Stripe and private team server require their own hosting. Keep the same browser profile and origin. Export backups before clearing data, moving origins or uninstalling. Only the optional encrypted export protects its archive with a passphrase. The owner must secure the running device and retain separate backups.

### Installed application decision

The PWA reuses local browser storage, service worker, same-origin request policy and existing offline deployment. The [Linux trial](docs/release-evidence/studio/installed.json) used a fresh profile and virtual display with system Chromium 156. DevTools installed the manifest, checked OS registration, requested standalone display and launched the app. The test required a positive display-mode query. Playwright entered text, selected the last two characters, verified Ctrl+0 through Ctrl+9 against the actual block types and selected text, undid and redid a change, saved, reloaded offline, checked the line and removed the app. This covers automated browser delivery only.

If hardware shows persistent shortcut interception, evaluate a signed [Tauri WebView shell](https://v2.tauri.app/concept/architecture/) with native menus first. It uses platform engines, so IME, storage migration, editor selection and print need per-platform testing. [Electron](https://www.electronjs.org/docs/latest/tutorial/keyboard-shortcuts) offers a bundled Chromium and menu accelerators at a larger runtime and security-update cost. Neither wrapper was introduced or built. A native host still needs key testing, data migration, updater ownership, signing and owner approval.

## Release gates

- **Product and speed** — The 175-page second-frame p95 fell from 34.4 to 32.2 ms. First-frame p95 rose from 25.4 to 27.0 ms. On 285 pages the second frame measured 56.3 ms and 46.2 ms on retry. The 16.7 ms goal remains unmet. The 100-character query fell from 402.41 to 156.75 ms in a paired development measurement. Large queries still block the story view during a cold read. The main entry is 1,698.40 kB, 559.38 kB gzip. Review startup and keyboard latency on representative devices.
- **Verification** — 190 local tests passed with PostgreSQL. The three-engine sweep passed 191/192. That WebKit journey passed twice with one worker in 25.6 and 23.8 seconds, using the original timeout. The subsequent timed AV set passed 9/9. The seven historical browser failures were reproduced and resolved with controlled fixtures. Physical keyboards, Mac and Windows installs, screen readers, real zoom and editorial user acceptance remain open.
- **Content and fidelity** — test representative authorised features and series, vendor-native revisions, PDF Unicode, print parity, high-volume archives and broad spoiler review. Narrative checks depend on explicit evidence. Casting search is local. Rights remain the uploader’s responsibility.
- **Services and recovery** — use an isolated hosted database to check permissions, co-writing, backup, recovery and load. The earlier hosted database block remains open. Test provider data retention, actual billing, credentials, live connectors, Stripe in test mode, mail and revocation. Local mock streams establish integration behaviour only.
- **Owner decisions** — confirm artwork and dependency rights, commercial terms, support, privacy, account deletion, release signing and approval for distribution. Keep the existing one-off plan and optional team hosting. [Commercial review](https://github.com/kierantrestain/Swdr/pull/2) · [Runbook](docs/release-runbook.md)

## Historical rc.1 release report · 11 December 2026

**NO-GO for production on 11 December 2026.** Release candidate work is on `release/swdr-v1.0.0`. The production alias and main branch are outside the release changes.

| Item | Status |
| --- | --- |
| Product baseline | `af56be84280966ab923b592a9990707a87c622db` |
| Release benchmark | `10da3d247fc7a81bb91342baf1d0502269352fd9`, integrated on the release branch |
| Release candidate source | [`670cdfced0a364c83de4786b156dc3e58de77775`](https://github.com/kierantrestain/Swdr/commit/670cdfced0a364c83de4786b156dc3e58de77775) |
| Licensing review | Draft [PR #2](https://github.com/kierantrestain/Swdr/pull/2) at `c9c312ad3ab748c725fc4e8b256c419254384992`. Dependency notices adopted; ownership and commercial clearance pending |
| Last verified production alias | `https://swdr.vercel.app/` at the main baseline. It is the existing production app |
| Isolated preview | [Protected candidate deployment](https://swdr-v1-rc-preview-jexxtaxmi-kierantrestain-9646s-projects.vercel.app/) is READY at the release SHA. All 12 deployed smoke checks passed. Hosted PostgreSQL provisioning is still blocked. |
| Release checks | 150 local tests with real PostgreSQL and 55 Chromium tests passed. The selected Firefox/WebKit matrix recorded 23 passes and seven failures. Foreground typing on 175 pages measured 32.20 ms median p95. |
| Commercial model | Existing one-off purchase retained |

The release gate requires hosted PostgreSQL and collaboration verification, owner/legal clearance, provider approval and credentials, accessibility evidence and genuine format samples. The [acceptance matrix](ACCEPTANCE_MATRIX.md) records the evidence, [feature register](FEATURE_REGISTER.md) describes scope, and [defect register](DEFECT_REGISTER.md) tracks remaining work. [Security report](SECURITY_REPORT.md) · [Performance report](PERFORMANCE_REPORT.md) · [Change log](CHANGELOG.md) · [Screenshots and evidence](docs/release-evidence/README.md) · [Methodology and sources](docs/release-methodology.md) · [Deployment and recovery runbook](docs/release-runbook.md) · [Legal and support draft](docs/release-legal-and-support.md).
