# SWDR 1.0.0 licence register

14 December 2026 · Private local candidate · **Commercial release approval outstanding**

The candidate contains Free features and local samples. Existing Studio profiles retain access. The separate hosted code includes Pro activation and restoration. These engineering choices confer no new distribution rights. The owner must approve external distribution of both tiers, including public free downloads. Keep the candidate and its evidence private until then.

## Package and notice verification

The [notice index](THIRD_PARTY_NOTICES.md) identifies each production npm package, declared version and terms, original source and [preserved texts](LICENSES/). It also records the separate PDF typeface. The upstream texts govern each component. A package count or licence identifier alone omits important conditions and attributions.

| Scope | Inventory and evidence | Interpretation |
| --- | --- | --- |
| Source and tooling | [Dependency lock](package-lock.json) and [source inventory](docs/release-evidence/v1/source.cdx.json) | Build and test dependencies have a wider scope than runtime dependencies. Reassess their terms before distributing a development environment or build tools. |
| Production npm dependencies | [Production inventory](sbom.npm-lock.cdx.json) covers 53 installed paths, 51 names and 52 distinct name and version pairs. Lucide React has two versions and one duplicate installation. | Includes packages used by server code. The static archives include the full production notice set for completeness. A notice alone does not imply executable inclusion. |
| Static web archive | [File and component inventory](docs/release-evidence/v1/swdr-1.0.0-local-rc-web.cdx.json) records 165 archive entries, 25 npm libraries and a separately identified embedded typeface. | Retain `THIRD_PARTY_NOTICES.md` and `LICENSES/` at the site root. |
| Portable PWA archive | [File and component inventory](docs/release-evidence/v1/swdr-1.0.0-local-rc-portable-pwa.cdx.json) records 170 archive entries, the same 25 libraries and embedded typeface. | Retain `web/THIRD_PARTY_NOTICES.md` and `web/LICENSES/`. The launcher requires a separately installed Node.js 22 or newer. |
| Excluded from application archive scope | Browser, runtime installation, operating system, hosting environment, database server, mail, payment and inference services | Review each actual server deployment, vendor agreement and any future bundled runtime or installer separately. The visual review archive is internal evidence and has no clearance for promotional use. |

For the [recorded archive hashes](SHA256SUMS) beginning `af3e863fbb21` for web and `fad3cce127d1` for portable, the complete ZIP hashes and each member's SHA-256 matched the corresponding inventory. The notice index and all 55 files under `LICENSES/` matched the source bytes in both packages. The library records in each archive inventory declare 20 MIT, three ISC, one BSD-3-Clause and one OFL-1.1. The separate Noto font adds one more OFL-1.1 component.

The [notice copy step](scripts/copy-licence-notices.mjs) compares production versions and SHA-512 pins with the reviewed inventory. The [package builder](scripts/package-release.mjs) checks included notices, compares bundled dependency metadata, verifies the embedded font digest and inventories the extracted files. Repeat the review on every dependency or package change. Keep the inventory, notices, archive and checksums together.

## Third-party terms

Counts below refer to the 52 distinct production npm name and version pairs. Preserve the full text for every covered copy and check additional notices inside each licence file.

| Declared terms | Count | Handling |
| --- | ---: | --- |
| MIT | 42 | Keep copyright and permission notices, including the warranty disclaimer. Preserve [Astryx's palette credits](LICENSES/astryxdesign-core@0.7.16/THIRD_PARTY_LICENSES.md) with its own licence. |
| ISC | 5 | Keep copyright, permission and disclaimer text. Lucide React [0.468.0](LICENSES/lucide-react@0.468.0/LICENSE) credits Feather under MIT. Version [1.74.0](LICENSES/lucide-react@1.74.0/LICENSE) also lists Feather-derived icons and includes the MIT text. Preserve both files. |
| BSD-3-Clause | 1 | Preserve the [intl-messageformat conditions and disclaimer](LICENSES/intl-messageformat@11.2.15/LICENSE.md) with source and binary distributions. Do not imply endorsement. |
| Apache-2.0 | 2 | The Anthropic SDK and OpenTelemetry API require the licence and applicable notices. Mark changes when distributing modified files. Keep the SDK's [additional MIT text](LICENSES/anthropic-ai-sdk@1.10.0/LICENSE-MIT). Check patent and trademark conditions. |
| Unlicense | 1 | Retain the [fast-sha256 dedication and disclaimer](LICENSES/fast-sha256@1.3.0/LICENSE) and confirm treatment in intended jurisdictions. |
| OFL-1.1 | 1 | Courier Prime is the npm typeface. The additional PDF font comes from outside npm. Follow the font conditions below for both. |

### Fonts

- **Courier Prime** — The Courier Prime Project Authors, 2015. The screen font comes from [Fontsource Courier Prime 5.3.0](LICENSES/fontsource-courier-prime@5.3.0/LICENSE).
- **Noto Sans Mono Regular 2.006** — Google LLC, 2015. The PDF exporter carries the unmodified TrueType file from Debian `fonts-noto-mono 20201225-2` under the [SIL Open Font License 1.1](LICENSES/noto-sans-mono@2.006/OFL.txt). The [conversion script](src/interchange/fonts/prepare-noto.py) packages compressed bytes and a separate glyph map. The inflated font's SHA-256 is `6b692c4b6d15ccf59f1c1fe8d11cb8a92f51960f3e9f1f523781755a3af7e29f`.

Retain the copyright and licence with the font software. Do not sell either font by itself. Keep derivatives under the OFL, check reserved names before modifying fonts and avoid implying author endorsement. Embedding a font does not impose the OFL on a writer's manuscript.

## SWDR assets and research

| Material | Record and boundary |
| --- | --- |
| Product code, samples and brand | No root product licence appears in this candidate. Confirm the rights holder, contributor and contractor assignments, prior grants, generated material, sample text, character likenesses, name and marks. Keep a dated record for each approval. |
| Install icons, covers and portraits | [Artwork provenance](docs/asset-provenance.md) records geometric install icons and procedural covers and portraits. Seven demo photographs from `649c095` were removed and two earlier icons from `8eb4b7d` replaced because the rights record was missing. Preserve repository history. Check historical screenshots, old builds and sample exports independently before reuse. |
| Writer uploads and imported projects | Record author, source, permission, credit and intended use for each photo, headshot, text or media item. A selection timestamp or rights label alone cannot establish ownership. Obtain any required consent before sharing or issuing material. |
| Engineering references | [Pinned research notes](docs/research/v1-workflows.md) credit Matt Pocock's skills, Meta's Astryx and morluto's REA under MIT, and Damir Sokolovsky's Unslop under CC BY 4.0. These reviews informed tests and design choices. The distributed Astryx package is separately pinned to 0.7.16. Preserve source, author, licence and change notices if redistributing adapted material. |
| Publisher material | The workflow review used public documentation. It records source links and retrieval evidence. Vendor text and applications were excluded from distribution. Obtain permission for any third-party test project, illustration, logo or comparison material before reuse. |

## Outstanding decisions and previous evidence

The [earlier licensing review](https://github.com/kierantrestain/Swdr/pull/2) and [audit at c9c312a](https://github.com/kierantrestain/Swdr/blob/c9c312ad3ab748c725fc4e8b256c419254384992/COMMERCIAL-LICENCE-AUDIT.md) are historical evidence from a separate branch. Its draft reservation of rights confers no approval here. Preserve prior customer promises, contributor terms and any existing licence grants.

1. **Product owner and legal reviewer** — Document the chain of title and approve the entities, permitted uses, territories and rights in each sample and product asset. Resolve prior licence obligations before choosing terms for SWDR itself.
2. **Commercial owner** — Approve the proposed one-time Pro price, entitlement duration, offline renewal, recovery and refund policy. Define separately metered services, support, tax and statutory cancellation rights. [Plan implementation notes](docs/plans.md) record the engineering defaults.
3. **Privacy and operations owners** — Confirm data-processing permissions, service providers, retention, export, deletion and contact routes. Complete the [draft terms and support review](docs/release-legal-and-support.md) and [security gates](SECURITY_REPORT.md).
4. **Release owner** — Record the approved source revision, exact archive hashes, territories, channels, licence text, approvers and date. Repeat for any different hosted build or installer. No such approval is recorded in this register.
