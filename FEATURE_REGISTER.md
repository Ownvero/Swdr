# SWDR 1.0.0 requirement register

14 December 2026 • App `6f6159d` • Private local candidate

Line numbers refer to the 14-section completion brief. VERIFIED applies to the stated scope in the evidence column. PARTIAL means either coverage or implementation is incomplete. MISSING identifies an absent capability. BLOCKED needs an external prerequisite. NOT APPLICABLE marks an exclusion or unmet condition. Rows with narrower scope take precedence over group outcomes. The [acceptance matrix](ACCEPTANCE_MATRIX.md) separates automated checks from live service or device acceptance.

## 1–3 · Mission, engineering and recovery

| Lines | Requirement | Status | Evidence and limits |
| --- | --- | --- | --- |
| 5, 13, 224, 226 | Professional Free and Pro release | PARTIAL | Both modes share a frozen local app. Native compatibility, latency and commercial acceptance are open. |
| 7–11, 14–18 | Recover Studio and continue in place | VERIFIED | [Progress](BUILD_PROGRESS.md) traces the continuation from `f999de0`, preserving the codebase, history, visual system and project format. |
| 22–30 | Four pinned repositories and seven professional workflows | VERIFIED | [Revisions, source files, licences, official product material and hashes](docs/research/v1-workflows.md). No wholesale application import. |
| 31 | Attribution and IP boundaries | PARTIAL | Notices included. Ownership and distribution authority await review. |
| 32–34 | Retain stack, local computation and optional AI | VERIFIED | React, TypeScript, ProseMirror, browser storage and PostgreSQL retained. No new runtime npm dependency. |
| 35–37 | Independent worktrees, pushes and local verification | VERIFIED | Six bounded workstreams, integrated commits and local Playwright / PostgreSQL. No Actions runs requested. |
| 41, 43–44, 47–48 | Audit, classification, continuity and evidence | VERIFIED | Prior reports retained below and in Git. Use the current reports, raw samples, source SHA and operator steps for continuation. |
| 42 | Previous results and all original images | PARTIAL | Repeated 190 tests. Recovered 191/192 report and 11 comparison files in Git. [Studio receipts](docs/release-evidence/studio/README.md). The original separate archive is missing. The replacement gallery has 188 fresh captures. |
| 45 | Resolve outstanding defects | PARTIAL | [Defect register](DEFECT_REGISTER.md) identifies fixes and remaining gates. |
| 46 | Preserve data, evidence and rollback | VERIFIED | Additive schema, no live mutation. [Two-way upgrade exercise](docs/release-evidence/v1/rollback.json) on one local origin. Hosted restore unverified. |

## 4 · Free

| Lines | Requirement | Status | Evidence and limits |
| --- | --- | --- | --- |
| 52, 54–55, 68–70 | Free writing without quotas on local projects, scripts, scenes or characters | VERIFIED | No subscription, adverts, watermark, account or model required. Browser storage, import safety limits and initial season batch sizes still apply. [Policy](src/workspace/entitlements.ts) |
| 56–59 | Page and title layout, Enter, Tab, SmartType, completion, dialogue pairs, parentheticals, transitions, search, replace, focus and scene navigation | VERIFIED | [Writing](tests/writing.spec.ts), [review](tests/script-review.spec.ts) and [print checks](tests/print-golden.test.ts). Scope is the supported screenplay format. |
| 60 | Remappable platform shortcuts | PARTIAL | [Command mapping](SHORTCUT_GUIDE.md) and installed Linux Ctrl tests. Physical Mac and Windows sign-off pending. |
| 61–62 | Profiles, photos, avatars, basic evidence, outline and planning | VERIFIED | [Free casting](tests/casting.spec.ts), [beat tests](tests/beat-plan.test.ts) and access checks. |
| 63 | Screenplay templates | VERIFIED | [Project creation](src/workspace/project.ts) uses screenplay defaults for film and television, with separate stage and AV formats. |
| 64 | PDF and Fountain interchange | PARTIAL | Text-layer intake and supported exports pass. Scans, complex scripts and third-party fidelity have limits. |
| 65–66 | Offline writing, autosave, recovery, backups, light and dark | VERIFIED | [Recovery](tests/writing.spec.ts), [installed app](docs/release-evidence/v1/installed.json), encrypted recovery and both appearance tours. |

## 5–6 · Pro, activation and purchase

| Lines | Requirement | Status | Evidence and limits |
| --- | --- | --- | --- |
| 74–77, 99, 110 | One product and format, proposed price, separate service costs and no live changes | VERIFIED | Plans label £99 proposed. The static edition cannot sell or restore. [Configuration](docs/plans.md) |
| 78–82 | Film and series views, relationship networks, dossiers, performers, seasons, chronology and knowledge | PARTIAL | Supported evidence and interactive views work locally. See section 9 for inference, data and disclosure limits. |
| 83 | Beat planning, issued revisions, locked pages and comparison | VERIFIED | [Beat board](tests/beat-plan.spec.ts), [script checks](tests/script-review.test.ts), [layout](tests/writing-segments.test.ts). Source-linked reorder has restrictions on locks, ambiguous references, stage and AV. |
| 84–88, 92 | FDX, production planning and documents, specialist workspaces, reports, archives and exports | PARTIAL | Local scheduling, cost, revision and issue scenarios exercised. See sections 10–11. No vendor certification or production sign-off. |
| 89–91 | AI specialists, Claude and ChatGPT connectors and private teams | PARTIAL | UI, server and local database checks. External account and connection acceptance is blocked. |
| 94 | Central feature and hosted limit decisions | VERIFIED | [Registry](src/workspace/entitlements.ts), [access tests](tests/access.test.ts) and server plan tests. |
| 95 | Hosted permissions and signed offline entitlement | VERIFIED | Real local server and disposable PostgreSQL. P-256 verification with temporary keys, tamper rejection, offline production and authenticated downgrade. Client state cannot grant a server role. |
| 96 | Preserve earlier access and promises | PARTIAL | Unmarked Studio stores keep local tools. Fresh profiles cannot prove anonymous prior access. Old account grants are honoured. Owner reconciliation remains open. |
| 97–98 | In-place activation and continued access to work | VERIFIED | [Licence rehearsal](scripts/verify-licence.ts), [archive](tests/archive-integrity.test.ts) and [access](tests/access.spec.ts). Local drafts, media and backups remain available. FDX source export exception retained. Revoked team access is separate. |
| 103–104 | Stripe Checkout, verified events, restoration, recovery, duplicates and refunds | PARTIAL | [Database cases](server/team-plans-postgres.test.ts) and [proof checks](server/team-licence.test.ts). No Stripe transaction or delivered recovery email. |
| 105 | Pricing, comparison and checkout experience | PARTIAL | [Desktop](docs/release-evidence/v1/access/laptop-plans.png) and [phone](docs/release-evidence/v1/access/phone-plans.png) comparison. Hosted handoff needs approved sandbox configuration. |
| 106–108 | Contextual prompts and isolated Pro samples | VERIFIED | Fresh Free project, direct Pro URL, sample with distinct ID and return to unchanged draft. Prompts appear at advanced destinations. |
| 109 | End-to-end acceptance of both tiers | BLOCKED | Separate local tests do not cover an installed paid purchase from Stripe through recovery. |

## 7–8 · Editor performance and professional writing

| Lines | Requirement | Status | Evidence and limits |
| --- | --- | --- | --- |
| 114, 119, 121–124 | Profile editor phases and publish all five sizes, rapid input, worker overlap and historical regression separately | VERIFIED | [Method](docs/editor-benchmark.md), [measurements and misses](PERFORMANCE_REPORT.md). Trusted keyboard input, post-reload equality, original second-frame assertion retained. |
| 115–117 | Worker analysis, incremental updates, selective rendering, memoisation, route splitting and offline operation | VERIFIED | [Worker tests](tests/story-analysis.test.ts), [segments](tests/writing-segments.test.ts), direct routes and old-tab offline cache. Some lookup, fallback work and document conversions stay on the main thread. |
| 118 | Cursor, selection, composition, undo and text identity | PARTIAL | Browser and model checks including segment joins, both endpoints and IME events. Actual input methods and international hardware remain open. |
| 120 | p95 below 16.7 ms on representative devices | PARTIAL | Failed cells remain release issues. The Linux runner cannot certify customer hardware. |
| 128–129 | Margins, scenes, dual lines, alternate dialogue, annotations and revisions | VERIFIED | [Layout goldens](tests/print-golden.test.ts), [review cases](tests/script-review.test.ts) and [writing journeys](tests/writing.spec.ts). Native parity remains a separate gate. |
| 130, 132–133 | Mac Command and Windows Ctrl digits, interception, IME, layouts and assistive hardware | PARTIAL | [Shortcut guide](SHORTCUT_GUIDE.md). Only browser-delivered events are controllable. Linux installed Chrome covers all ten digits and real zoom. |
| 131, 134 | F2, custom mappings, save, interruption and recovery | VERIFIED | [Shortcuts](tests/shortcuts.spec.ts), journal replay and competing-tab recovery. Lost storage and simultaneous journal failure can still require extracting open text. |
| 135 | Conditional native wrapper | NOT APPLICABLE | No evidence yet that a wrapper is required. Decide after the physical keyboard matrix. |

## 9 · Intelligence, casting and scope

| Lines | Requirement | Status | Evidence and limits |
| --- | --- | --- | --- |
| 139 | Overview, Characters, Relationships, Timeline, Storylines and Continuity | VERIFIED | [Studio journeys](tests/studio.spec.ts), [story map](tests/story-map.spec.ts) and final gallery. |
| 140 | Usability at scale | PARTIAL | 24-episode series, large network and search tests. Founder walk-through and representative device checks needed. |
| 141–145 | Character, reference and cast images, crop, movement, replacement, removal, preferred portraits and illustrated fallback. Confirmed, shortlisted, dream and former records | VERIFIED | [Casting logic](tests/casting.test.ts), [portrait views](tests/casting.spec.ts) and [network](tests/story-network.spec.ts). Locally supplied images only. |
| 146 | Image persistence, restoration, offline and authorised collaboration | PARTIAL | Image hashes, crop and attribution checked on upgrade and rollback. Restricted server projections tested locally. No live cross-device verification. |
| 147 | Chronology, knowledge, relationships, locations, possessions and open threads | PARTIAL | [Records](tests/story-records.test.ts) and [independent checks](tests/story-accuracy.test.ts) use structured facts and cited sources. No claim to find every contradiction in prose. |
| 148 | Distinguish script evidence, authored canon and AI interpretation | PARTIAL | Source links, approval state, draft-only checks and reviewed suggestions. Unstructured interpretations still need writer review. |
| 149 | Historical portraits, approved records and issued references | VERIFIED | [Issued portraits](tests/production-breakdown.spec.ts) and archive checks. Never-captured historical portraits cannot be reconstructed. |
| 150–151 | Episode and reveal restrictions, private casting, future information and writer notes | PARTIAL | [Team boundaries](docs/team-release-security.md), scoped search, network and source tests. Author-entered titles and free text can contain spoilers. Audience filters are editorial controls. |
| 152 | External actor catalogue | NOT APPLICABLE | Explicitly excluded from V1. |

## 10–11 · Specialist work and interchange

| Lines | Requirement | Status | Evidence and limits |
| --- | --- | --- | --- |
| 156, 163 | Complete primary film, TV, stage, documentary, advertising and creator workflows | PARTIAL | All six project types retained. No exhaustive professional acceptance of each format, device or control. |
| 157 | Beats, outlines, breakdowns, cast, locations, props and requirements | VERIFIED | [Beat plan](tests/beat-plan.spec.ts) and [production](tests/production-breakdown.test.ts) check manual and derived records. |
| 158 | Schedule, strips, budgets, storyboards, shot lists, sides and call sheets | PARTIAL | [Scheduling](tests/production-stripboard.spec.ts), [costs and reissue](tests/production.spec.ts) and sampled visual flows. Full crew document and printer review pending. |
| 159–160 | Stale production records, issued versions and source references | VERIFIED | Linked script changes tested after issue, with originals preserved and source-aware review. Detached legacy records need review. |
| 161 | Documentary research, interviews, evidence and timed AV | PARTIAL | 75-minute outline, correction, four reissued outputs and [AV tests](tests/av.spec.ts). Independent documentary delivery review outstanding. |
| 162 | Creator scripts, teleprompter, repurposing, captions and publishing packs | PARTIAL | [Timing, captions and platform checks](tests/creator.test.ts) and browser tour. Physical prompter and publishing handoff unverified. |
| 167, 169–170, 175 | FDX, DOCX, Fountain, PDF and SWDR round trips, retained bytes and warnings | PARTIAL | [Conversion limits](docs/interchange.md) and [offline results](docs/release-evidence/v1/interchange/README.md). 20 independent files, retained originals, mixed revisions, scene numbers and dual dialogue. Unknown extensions, tracked edits, private notes and page locks have limits. Keep original and native backups. |
| 168 | Authorised native vendor corpus | BLOCKED | Previous official templates and independent files do not establish native Final Draft compatibility. Need approved vendor-generated projects and applications. |
| 171–172 | Unicode, embedding and Letter/A4 fidelity | PARTIAL | OFL Noto Sans Mono, searchable extended Latin, Greek and Cyrillic, Poppler renders and exact offline hashes. Physical output unverified. |
| 171 | CJK and complete complex script shaping in downloaded PDF | MISSING | Unsupported glyphs stop export. Preserve source, use editable export and verify with a capable typesetter. |
| 173–174 | Encrypted archives, referenced media, malformed input, interruption and historical restoration | VERIFIED | [Integrity](tests/archive-integrity.test.ts), [large case](tests/support/large-backup.ts) and upgrade rehearsal with Studio. 20 MiB random media across 24 documents within the archive safety budget. |

## 12–13 · Experience, AI, accounts and collaboration

| Lines | Requirement | Status | Evidence and limits |
| --- | --- | --- | --- |
| 179–184, 187–188 | Studio direction, Astryx, Unslop review, hierarchy, focus, navigation, empty states, themes, mobile and consistent tiers | VERIFIED | Retained the existing design system, sample cover artwork, writing focus and compact in-context actions. [Reference review](docs/research/v1-workflows.md), [six Free views](docs/release-evidence/v1/access), [188 captures](docs/release-evidence/v1/visual-manifest.json) and browser tours. This covers sampled layouts. |
| 185 | Keyboard, focus, screen readers and real zoom | PARTIAL | Linux standalone 200% browser zoom, [axe samples](docs/release-evidence/v1/access/axe.json) and browser keyboard flows. Incomplete automated checks and manual assistive technology remain. |
| 186 | Every visible control | PARTIAL | Journey coverage across all major areas. No exhaustive proof for every combination of control, data, role and device. |
| 192 | Specialists, explicit model and reviewed insertion | PARTIAL | [Evidence restrictions](tests/ai-evidence.test.ts) and simulated stream to editor. Provider quality and live delivery unverified. |
| 193 | Optional local models and customer API keys | BLOCKED | [Configuration](docs/ai.md). No authorised model endpoint or customer key available for acceptance. |
| 193 | Subscription-funded in-app inference | MISSING | Read-only project connectors are separate. No verified official delegated subscription billing flow. Do not reuse website cookies. |
| 194 | Local writing and deterministic intelligence without AI | VERIFIED | Disconnected operation and local projection tests. |
| 195 | Injection, disclosure and cost controls | PARTIAL | Context review, explicit send, restricted sources, model checks and budget tests. Provider charging and external retention remain operator gates. |
| 196, 215 | Isolated hosted PostgreSQL and protected candidate preview | BLOCKED | Vercel-managed Neon refused direct provisioning. [Runbook](docs/release-runbook.md) records the dedicated project and exact remaining operator steps. |
| 197–198 | Accounts, invitations, grants, presence, simultaneous edits, conflict, revocation, closure, mail and restoration | PARTIAL | Real loopback server, [local database](server/team-postgres.test.ts) and [two-writer](tests/team-live.spec.ts) scenarios. Paid account closure requires review. No hosted mail, recovery point or live backup rehearsal. |
| 199–201 | Protect production, record operator work and separate synthetic acceptance | VERIFIED | Local disposable databases, test event fixtures and synthetic identities. External actions and prior deployment evidence are separated. |

## 14 · Distribution and decision

| Lines | Requirement | Status | Evidence and limits |
| --- | --- | --- | --- |
| 205–206 | Authentication, entitlement checks, isolation, file processing, SSRF, XSS, CSRF, SQL, AI and revocation | PARTIAL | [Security report](SECURITY_REPORT.md) covers checks and residual risks. Confirmed revocation removes local team cache and export UI. Offline resume and already delivered copies limit recall. |
| 207 | Source and distribution inventories, audits, secret scans and notices | VERIFIED | [Licence register](LICENCE_REGISTER.md), CycloneDX files and reviewed scanner findings. No assurance about future advisories. |
| 208 | Commercial rights and distribution approval | BLOCKED | Owner and legal review outstanding. |
| 209 | Portable PWA and static web packages | VERIFIED | [Installation](INSTALLATION_GUIDE.md), platform launch scripts, identical site assets, per-file digests and checked archives. |
| 210–211 | Installation, offline, update, rollback, backups, origin protection and uninstall | PARTIAL | Installed Linux browser and two-way local migration. Require Windows and Mac device results. Keep the same scheme, host, port and profile. |
| 212 | Local suite and three engines on matching source | VERIFIED | [Acceptance record](ACCEPTANCE_MATRIX.md) gives first attempts, exclusions and repeat outcomes. Execution alone does not clear performance or device gates. |
| 213 | Intermittent WebKit history regression | VERIFIED | Removed duplicate route work, indexed overview data and strengthened Forward assertions. [Contention history](docs/research/v1-navigation.md). The 60-second tour passed both serially and under three-engine load. See final timings and stress limits. |
| 214 | Representative examples and founder review | VERIFIED | [Scenarios](INTERNAL_TESTING_GUIDE.md) use four bundled examples and new local drafts. Founder approval remains outstanding. |
| 216 | Both tiers, payments, recovery and actual providers | BLOCKED | Local software flows checked separately. Payment network, mail and model accounts remain disconnected. |
| 217–222 | Reports, checksums, reproducible checkpoints, status separation and local-only handoff | VERIFIED | [Build report](FINAL_BUILD_REPORT.md), [release status](RELEASE_STATUS.md) and [continuation](BUILD_PROGRESS.md). No protected merge, stable release, commercial terms or production change. |

---

# SWDR feature register

Use [acceptance matrix](ACCEPTANCE_MATRIX.md) for test results and [defect register](DEFECT_REGISTER.md) for outstanding release work. "Present" records implementation in the candidate. "Verified" requires the scoped evidence in the matrix.

## Studio candidate · 12 December 2026

| Area | What the writer can do | Limits and evidence |
| --- | --- | --- |
| Projects and navigation | Resume active or recent scripts, open the episode rail, fold production tools, search commands or follow an existing route. Projects, Write, Outline, Story Intelligence, Production and Files remain primary. | [Navigation tests](tests/shell-navigation.spec.ts). Several specialised production and Creator tools keep their earlier layouts. Appearance changes vary by workspace. |
| Writing | Format ten elements with a shared command registry, keep Note separate, remap conflicts, use F2, adjust element flow, complete terms from the project, choose scrolling and page modes and inspect contextual suggestions. | [Guide](SHORTCUT_GUIDE.md) and [review checks](tests/script-review.test.ts). Rule-based checks and browser spelling cover selected patterns. Physical shortcuts, general grammar, multilingual print fidelity and the typing target remain open. |
| Outline | Move linked beats with keys or dragging, see dependencies and review script order against a restorable draft. | [Checks](tests/beat-plan.test.ts). Script application requires unambiguous scene links and eligible manuscripts. Locks, act headings, AV and stage documents restrict this action. |
| Film and Series Intelligence | Overview, Characters, Relationships, Timeline, Storylines and Continuity share project and structure filters, reveal cutoff and source navigation. Prior map, matrix, event and arc functions remain reachable. | [Scope tests](tests/studio.spec.ts). A restricted manuscript is read-only and whole-project outputs require returning to full scope. Audience mode is an editorial filter. Human review remains essential for prose, labels and filenames. |
| Casting and dossiers | Search, sort and switch gallery views. Record multiple performers, former casting, dreams and confirmed assignments. Set rights, adjust and crop portraits. Review biography, recurring phrases, scenes, dialogue, knowledge, arc and notes. | [Casting checks](tests/casting.test.ts). Performer candidates come from project records or manual entry. No third-party catalogue, face matching or automatic credit. Aliases are editable with ambiguity checks. A reversible bulk identity merge remains open. |
| Relationships | Explore portraits by pan, zoom, fit, pins, groups, focused neighbours, keyboard, minimap and reveal. Follow directed history and shared scenes. | [100-person benchmark](docs/network-benchmark.md). Pins last for the open canvas. Large networks prioritise selected edges. The list retains the remaining pairs. Shared scenes carry no inferred sentiment. |
| Timeline and continuity | Change scale and order, compare story time with disclosure, mark alternate chronology, link causes, setups and payoffs, record facts and compare approved and working records. | [Independent extraction](tests/story-accuracy.test.ts) and [record assertions](tests/story-records.test.ts). The checks need structured evidence. Full causal interpretation, automatic abandonment detection and a measured large-project editing latency budget remain open. |
| AI partner | Choose a specialist, inspect evidence and selected model, compare and accept chosen material, give feedback or undo. Operator estimates can limit spend. | [Provider and source rules](docs/ai.md). One perspective per send. Live credentials, actual costs, provider retention and editorial quality need separate acceptance. |
| Recovery and interoperability | Restore native or encrypted archives, review format warnings, keep pending typed text visible, reconnect writers and preserve an authorised copy after a downgrade. | [Interchange](docs/interchange.md) and [co-writing](docs/browser-recovery.md). Full revocation clears the team cache. FDX extensions, Unicode PDF and real hosted accounts have outstanding checks. |
| Delivery | Package static web and portable PWA archives with notices and checksums. | [Release status](RELEASE_STATUS.md). The portable launcher needs Node 22+. No native installer, release signing or production promotion. |

## Inherited capabilities and outstanding coverage at rc.1

| Workspace | Candidate coverage | Remaining coverage |
| --- | --- | --- |
| Professional writing | ProseMirror manuscript, screenplay and stage element flow, AV timing, SmartType, shortcuts, continuous editing, search, focus, pagination, numbered scenes, dialogue variations, inline styles, comments and issued revisions | Broad native revision interop, multilingual export, genuine script corpus, device speech and print/browser parity across formats |
| Story intelligence | Multi-script and folder intake, season ordering, character dossiers, relationship history and maps, timelines, events, knowledge, working and approved canon, deterministic checks and exact source links | Full machine-audited plot causality and edit impact, full generated-finding lifecycle, source links for all AI interpretations, scale and keyboard accessibility of graphs |
| Documentary and development | Beat planning, storyboard, pitch sheet, claim and evidence status, interviews/segments, host briefs, timed AV, dated issued outputs | Genuine documentary project workflow and independent support for review/approval and evidence retention |
| Production | Breakdown, catalogue, people/location/shot records, schedule/strips, conflict review, budget, sides, call sheets and issue/reissue | Operator-approved live acknowledgements/delivery, multicurrency and accounting validation, deeper schedule and cost impact coverage |
| Creator | Platform-specific pieces, scripts and previews, repurposing, captions/SRT, teleprompter, publishing pack and configurable publishing limits | Live publishing integrations and continual policy verification. Documented upload rules and manual checks are in [creator publishing](docs/creator-publishing.md). |
| Local data and collaboration | IndexedDB, browser journal, archive restore, offline shell, separate conflict recovery, hosted roles/membership, scoped episode grants, merge and live presence | Live preview provisioning and verification, storage exhaustion/upgrade matrix, historical episode archive constraints on hosted upload |
| AI | Hosted configuration, personal keys, OpenRouter sign-in, OpenAI-compatible custom endpoint, request context review, model/payer selection, MCP project access | SIWC approval, approved subscription-funded inference for other providers, live provider and connector proof, operator budget controls and local transport verification |
| Design and accessibility | Astryx application components/themes, responsive shell, demo projects, keyboard shortcuts | Source purity warnings, accessibility defects and full Unslop walkthrough across viewport/appearance combinations |
| Interoperability | FDX, Fountain, DOCX and PDF pathways, AV spreadsheets and native project archive; recognizers for several third-party bundles | Vendor-native sample matrix, PDF full Unicode and scanned-text extraction, exact native revision compatibility, broader long-project asset limits |
| Commercial operations | Existing one-off lifetime tier, Stripe checkout/webhook handling, password/session/invitation flows, dependency notices and a static `/about` overview | Test-mode Stripe end to end, account export/deletion/retention, legal clearance, operational spend/limits and production indexing approval |
