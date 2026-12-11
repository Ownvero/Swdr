# Changelog

## 1.0.0-rc.1

- Script archives preserve retained scene and episode references and artwork referenced by issued drafts. Issued call sheets use the portraits captured at issue time.
- When two local tabs change a manuscript, the second edit is saved as a separate recovery copy. The projects screen can export that copy while preserving the committed head.
- Story Intelligence and command search respect the current reveal cutoff. The story cutoff is kept in the workspace link.
- The AI partner shows the selected payer and asks for review of the exact project context before sending. Requests stay on the selected billing arrangement and model. An explicit story cutoff restricts the project context offered in the writing workspace.
- MCP links are read-only, limited to one project, revocable and valid for 30 days. Existing account-wide links need to be reissued. Password reset and session revocation are committed together.
- Stripe fulfillment requires a recorded checkout for the same account and preserves the original entitlement across retries. Pre-migration unpaid checkout links need to be recreated. The one-off price is £99.
- Creator publishing checks use documented upload routes and durations with configurable policy limits. Imported third-party archives use the same bounds as native archives.
- Team sign-out protects pending edits in the shared local cache. The writer scroll region is keyboard reachable, and Creator platform label contrast follows the theme.
- A static `/about` overview has canonical metadata and an explicit robots exception. The workspace, team and API routes retain no-index headers.
- Demo characters use initials and the app uses new original PWA icons. The build includes reviewed production dependency notices.
- The release test suite exercises the three native serverless entry points, isolated PostgreSQL migration, and optional Firefox and WebKit runs. The typing benchmark measures from trusted keydown and retains individual samples.
- Preview functions require explicitly isolated PostgreSQL configuration. The release branch requires a deliberate Vercel preview deployment.

See [release status](RELEASE_STATUS.md) for the deployment and remaining gates.
