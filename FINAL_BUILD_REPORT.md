# SWDR 1.0.0 final build report

14 December 2026 · **Private local candidate** · [Release decisions](RELEASE_STATUS.md) · [Verification](ACCEPTANCE_MATRIX.md) · [Remaining defects](DEFECT_REGISTER.md)

**Ready for internal testing.** Engineering verification is partial. Local public distribution and commercial release remain blocked. The version field is 1.0.0. The archives are explicitly marked local RC. No GitHub stable release, tag, production change, published terms or activated billing accompanies this build.

## What to open

1. Check the [SHA-256 file](SHA256SUMS) in the delivery folder. Extract the portable PWA, run `node launch.mjs` with Node 22 or later and open [the loopback application](http://127.0.0.1:17444/). Keep existing profiles on the same address. Read the [backup steps](INSTALLATION_GUIDE.md) before updating.
2. Start a Free draft or open **SWDR Free → Explore a Pro sample**. Try **The North Shore**, **The Evidence Room**, **Night Signal** and **Frame by Frame** using the [internal test guide](INTERNAL_TESTING_GUIDE.md). Sample projects are independent local copies.
3. Extract the visual review archive and open its `index.html`. It compares 47 working views across both themes in Studio and this build. The separate rc.2 screenshot archive could not be recovered. The original checked-in images and historical reports remain untouched.

| File | Intended use |
| --- | --- |
| `swdr-1.0.0-local-rc-portable-pwa.zip` | Local launcher for Linux, macOS and Windows. 170 entries. Linux installation exercised. Requires Node and a compatible browser. |
| `swdr-1.0.0-local-rc-web.zip` | 165 entries. Static application for a private loopback or HTTPS origin with the documented response headers. |
| Matching `.cdx.json` files | 25 bundled libraries with licence identifiers, embedded font and per-file digests. See [licences](LICENCE_REGISTER.md). |
| `swdr-1.0.0-local-rc-visual-review.zip` | 188 newly captured PNGs, comparison viewer, [manifest](docs/release-evidence/v1/visual-manifest.json) and internal hashes. |

## Source freeze

| Checkpoint | Meaning |
| --- | --- |
| `f999de01133de17a64e586ef2d178bcaf25572c0` | Recovered Studio, 190 passing local tests and previous evidence |
| `37c0b48847ea4c349cddb6b0188645de4f57ab0b` | First integrated build. Rejected for a cold command search regression. |
| `6f6159d2da4d51c4a2b6e19ca1ce2a8b19f0f2bf` | Frozen application. Verified against a second build from a fresh Git archive. |
| `b7243f3d79c049c73185aa70085dd9206313abb3` | Final packaging inventory and delivered archive digests |
| `3bcada5507de2d8d5502f4bee9ec89d0811a28bf` | Final integrated verification scripts, stricter graph readiness test and requirement decisions |
| `64b0f8990ccbd1fd23a78647c7807904d1ec850b` | Checkout used to run the final typing measurements against the identical frozen app |

Continue from the tip of [codex/swdr-story-studio-rc](https://github.com/kierantrestain/Swdr/tree/codex/swdr-story-studio-rc). [Build progress](BUILD_PROGRESS.md) explains how to prove the application source matches these receipts. Later report commits do not change runtime inputs.

## Delivered changes

- **Writing.** Shared Free and Pro format, editor update segmentation on long manuscripts, measured page batches, selection across document boundaries and composition protection. Opening Search loads no additional command code. The entry bundle fell from 1,698.40 to 1,054.44 kB. The size warning remains.
- **Story and delivery.** Cancellable background analysis for large projects, indexed overview data, profiles in Free, preferred portraits and scoped evidence. Earlier issued records remain source-linked. The project workflow keeps production, AV, documentary and creator tools alongside the editor.
- **Interchange.** Searchable monospaced Unicode PDFs for supported glyphs, preservation of mixed FDX revisions and Word emphasis, stronger archive checks and encrypted media recovery. Complex text shaping, CJK, native Final Draft acceptance and physical print review remain open.
- **Plans and teams.** Central policy, contextual samples, authenticated restoration, P-256 proofs, payment-event reconciliation, narrower episode data, revocable reviews, key rotation checks and guarded account closure. [Security boundaries](SECURITY_REPORT.md) cover offline copies and manual handling for billed accounts.

## Verification and release limits

- **219/219** local tests passed, including disposable PostgreSQL. Type checking, ESLint and Astryx on the built app passed. The separate source scan has one grouped warning.
- **209/210** broad browser cases passed initially. Firefox attempted to focus a neighbour before indexing had produced one. The strengthened check passed twice in each engine. The separate 12-section navigation checks passed in all three engines both serially and concurrently. [All receipts](docs/release-evidence/v1/browsers.json).
- **3/10** first-frame typing workloads met p95 below 16.7 ms. The historical second-frame p95 passed at 32.5 ms on both 175 and 285 pages. [Raw samples and percentiles](PERFORMANCE_REPORT.md).
- Installed Free and separately configured signed Pro were exercised in standalone Chrome for Testing on Linux. Upgrade and rollback passed ten checks. The Pro proof used ephemeral keys and a seeded local account. Neither static package includes a signing service, checkout, database or provider credentials.
- The isolated hosted preview, live service tests, real customer hardware, ownership and owner approval remain outstanding. [Requirement-by-requirement disposition](FEATURE_REGISTER.md) and [operator steps](docs/release-runbook.md) define what remains.

## Decisions requiring owner review

The proposed one-time **£99** covers software only. Paid services need separate cost and availability decisions. The implementation retains local tools for pre-existing Studio storage, protects current project data during downgrade and uses a renewable 90-day offline proof in configured builds. That period is a provisional verification window. Existing anonymous access cannot be identified automatically in a fresh profile. Server permissions always come from the authenticated workspace. Review this policy, provider use, support, financial retention, privacy, prior grants and distribution rights before enabling sales.
