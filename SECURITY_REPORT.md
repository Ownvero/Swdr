# SWDR security release report

10 December 2026. Review of the release branch and local isolated test systems. See [acceptance matrix](ACCEPTANCE_MATRIX.md) for execution results.

| Area | Finding or established behavior | Residual release gate |
| --- | --- | --- |
| Accounts and teams | Secure, HTTP-only same-site sessions, database-backed role and episode checks, full-project owner checks, hashed credentials, and atomic reset/session revocation | Hosted Preview proof, account export/deletion/retention, and invalidation of access-key browser sessions when rotating a still-configured key |
| Preview isolation | Source refuses inherited database variables on Vercel Preview. Dedicated preview project uses Vercel Authentication | Obtain a dedicated empty DB and verify actual database access, startup migration and non-production data |
| AI privacy and cost | Client reviews exact text and payer. Server requires the selected model and prevents automatic model substitution. Story and screenplay context respect reveal boundaries. Provider error text stays out of client diagnostics | Approved provider auth, local-model live checks, provider allowance display, browser credential storage, real cancellation and operator spending controls |
| MCP | Release connector limits access by project and capability, expires/revokes links and revalidates credentials and current entitlement. Existing broad links require reissue | Live connector clients, hosting access log redaction for bearer links, auditable permissions and per-edit approval workflow. Previously accepted requests may finish during revocation |
| Billing and recovery | Existing £99 one-off model retained. Local tests cover signed events, exactly issued checkout ownership, verified payment states, 100% discount, concurrency, replay, and reset interruption. | Real Stripe test-mode and manual refund/chargeback reconciliation. Operator recovery key use and rotation require review |
| Imports and uploads | Existing archive validators cover constrained sizes, malformed input and exact ownership of restored references | Broader malformed-file corpus, asset size bounds and storage quota failures |
| Browser controls | Built configuration includes CSP, anti-framing, no-sniff, same-origin referrer and no-index headers | Full accessibility review and Cloud preview headers |
| Dependency and secret scanning | Baseline full npm audit reported 11 dev advisories. Patched full and production-only npm audits at tooling checkpoint `ecae6a9` reported zero. Gitleaks 8.30.1 scanned fetched reachable history with reports redacted | Verify exact final source package and legal provenance. The Git scan covers tracked history and excludes provider settings and external logs. |

The production and preview variables were audited by name/target. Secret values and production manuscript contents were outside this review. No intrusive testing was performed on the live deployment.
