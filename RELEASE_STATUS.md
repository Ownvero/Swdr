# SWDR 1.0.0-rc.1 release status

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
