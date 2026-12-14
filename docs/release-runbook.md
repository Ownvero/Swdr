# SWDR release preview and rollback

## 14 December 2026 decision

Keep 1.0.0 local. The connected Neon organisation again rejected standalone project creation because Vercel manages it. The Vercel connector can inspect the protected project and its integration but cannot create the separate Neon Marketplace resource. The CLI has no authenticated owner session here and the Cloud browser failed at startup. No candidate was deployed and no live secret or deployment was changed. The 10 December deployment receipts below refer to earlier builds.

Resume only in the dedicated project. Record the candidate SHA from [the build report](../FINAL_BUILD_REPORT.md), verify that its application source still matches the chosen branch commit and use a separate sandbox key pair. Complete [account, signing and Stripe checks](plans.md), [team security checks](team-release-security.md) and [provider review](ai.md). Install no paid plan and keep live checkout disabled. A successful database configuration probe alone does not clear any of those gates.

## Isolated preview

The protected Vercel project is `swdr-v1-rc-preview` (`prj_wznVLqPSigKoJB5eAtANnZg59lFd`) under `kierantrestain-9646s-projects`. Vercel Authentication covers all deployment URLs. The release project was created without a Git link, deployment, or production domain alias. The live `swdr` project has database credentials assigned to both Production and Preview. Keep preview development and release smoke tests on the dedicated project.

1. Create a new empty `swdr-v1-rc-preview` Neon project on the existing Free plan via the Vercel Marketplace. In the installation UI, select the existing owner team and confirm its Free plan (`free_v3`). The Marketplace billed plans would apply to the whole installation. Disable optional Neon Auth and Realtime. SWDR's session service uses PostgreSQL directly. Use a separate project so no customer records are copied from an existing Neon branch. [Neon Marketplace setup](https://neon.com/docs/guides/vercel-managed-integration#installation-walkthrough)

   With authenticated Vercel CLI in an isolated operator scratch directory, link the dedicated project and provision the Marketplace resource for Preview only. The prefix `SWDR_PREVIEW_` is intended to yield `SWDR_PREVIEW_DATABASE_URL` from the Marketplace `DATABASE_URL` value. Check the resulting key and environment before deploying. [Vercel integration CLI](https://vercel.com/docs/cli/integration#vercel-integration-add)

   ```sh
   vercel link --yes --project swdr-v1-rc-preview --scope kierantrestain-9646s-projects
   vercel integration add neon --name swdr-v1-rc-preview --billing-plan free_v3 \
     --meta region=iad1 --meta auth=false --meta realtime=false \
     --environment preview --prefix SWDR_PREVIEW_ --no-env-pull
   ```

2. Set `SWDR_PREVIEW_DATABASE_URL` as a sensitive Vercel variable for Preview only on `swdr-v1-rc-preview`, using the new Neon project's pooled endpoint. If the Marketplace connection can inject that exact key, connect only the dedicated Vercel project and select Preview only. Otherwise provision without linking and transfer the credential from the provider into the Vercel secret field. Keep the connection string out of Git, commands, evidence and screenshots. Confirm sensitive keys and targets with `decrypt=false` or the dashboard. Enable `SWDR_TEAM_SIGNUP=open` on Preview only while running controlled test accounts. Omit hosted AI, Resend, recovery and Stripe credentials unless dedicated test credentials are available. [Environment variables](https://vercel.com/docs/environment-variables)
3. Verify the pushed commit on `codex/swdr-story-studio-rc`. Its Git deployment configuration disables automatic deployment. Leave the protected branches untouched. Create the Preview explicitly through the Vercel deployment API after verifying the team, project, repository, remote ref and commit. On a project with an existing deployment record, omit `target` to select Preview. Vercel treats a new project’s first deployment as Production regardless of the requested target. A canceled first deployment counts, so retain the canceled record on the dedicated project. Use `forceNew=1` if retrying the same candidate after a canceled build. Confirm the provider returns the built-in Preview target, represented by `null`. The request shape is below. Pass the SHA as a full Git object ID. [Deployment environments](https://vercel.com/docs/deployments/environments#first-deployment) · [Create a deployment](https://vercel.com/docs/rest-api/reference/endpoints/deployments/create-a-new-deployment)

   ```json
   {
     "name": "swdr-v1-rc-preview",
     "project": "prj_wznVLqPSigKoJB5eAtANnZg59lFd",
     "gitSource": {
       "type": "github",
       "ref": "codex/swdr-story-studio-rc",
       "sha": "RELEASE_COMMIT_SHA",
       "repoId": 1460833653
     },
     "projectSettings": {
       "framework": "vite",
       "installCommand": "npm ci",
       "outputDirectory": "dist"
     }
   }
   ```

4. Confirm the deployment reaches `READY`, reports the expected SHA, and is associated only with the preview project. Verify its URL challenges a signed-out browser before proceeding. Open it in an approved signed-in Vercel session. Record the deployment ID, project ID, SHA and verified access result. Keep protection active for every test.
5. Check `GET /api/team` returns `405` with `Allow: POST`. Use browser devtools on the authenticated preview to call `fetch('/api/team', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'config' }) })`. A `200` with `data.signup` equal to the configured mode demonstrates the handler ran through database connection and schema setup. An unconfigured Preview should return `503` for this request. In the dedicated database confirm `swdr_team_projects` and `swdr_team_users` are empty before test setup. The function initializes the schema on the first database-backed request using a transaction and advisory lock.
6. Use synthetic accounts and scripts for creation, sign-in, project sharing, read/write restrictions, revocation, concurrent editing, archive export/restore and issued call-sheet preservation. Verify both owner and restricted collaborator results. Record only synthetic IDs and outcomes. Test Stripe or external AI separately with approved sandbox or test credentials. Capture build logs and QA screenshots without secrets or manuscript content.
7. After the review window, record the approved retirement time, disable signup and remove the Preview-only secret. Request approval to remove only the dedicated preview project and its isolated Neon project after confirming the two resource IDs and that required artifacts are retained. The production SWDR project and database are outside the cleanup scope.

## Production backup and migration rehearsal

Production release steps begin after owner approval. Record the current alias target and a known-good deployment before staging a release. At the initial review the production alias `swdr.vercel.app` resolved to Vercel deployment `dpl_A9jrfP87AoKmtprcNmi6gbDihmjc` at commit `af56be84280966ab923b592a9990707a87c622db`. Reconfirm the values immediately before the change.

1. Record the primary Neon project, branch ID, PostgreSQL version, recovery point and configured retention directly with the operator. Use a direct database connection and a PostgreSQL client at least as new as the server. Store connection details in an operator-controlled local service profile and password file with private permissions.
2. Create an encrypted logical backup in the approved access-controlled storage location. Operate from a private scratch location with `umask 077` and remove the working copy according to the backup policy. Record the UTC timestamp, the recovery point and checksum in the private release log.

   ```sh
   umask 077
   export PGSERVICEFILE=/private/operator/pg_service.conf
   pg_dump --dbname='service=swdr_production' --format=custom --file=swdr-pre-release.dump
   sha256sum swdr-pre-release.dump
   pg_restore --list swdr-pre-release.dump
   ```

3. Restore into a new dedicated, private rehearsal database. Verify row counts without exporting text, critical constraints and ownership. Run the candidate's schema migration and run the PostgreSQL integration and cold-start API checks. Rehearse the previous application's compatibility with the migrated schema. Store evidence securely and record elapsed restore time and the recovery point. Keep rehearsal data separate from the synthetic Preview database.

   ```sh
   pg_restore --dbname='service=swdr_rehearsal' --single-transaction --exit-on-error \
     --no-owner --no-privileges swdr-pre-release.dump
   ```

4. Prefer additive schema changes compatible with the previous application during the release window. SWDR runs `server/team-schema.sql` from `ensureSchema()` on the first database-backed request. Stage and verify the migration against the restored database before permitting the candidate to receive production database credentials. Reject deployment if the old application and new schema cannot coexist without an approved maintenance plan.

## Recovery

1. Pause promotion and record the live deployment and first failing signal. For an application-only regression and a compatible schema, restore the previous deployment in the production Vercel project. Verify the alias, method gate, account access, project reads and writes, and runtime health. Hobby supports rollback to the previous production deployment. [Vercel rollback](https://vercel.com/docs/cli/rollback)
2. For database corruption or an incompatible migration, stop writes while preserving the current database and its recovery point. Restore the pre-release snapshot or dump to a separate database and reconcile acknowledged changes after the backup time. Validate account and script integrity before directing traffic to the recovered database. Production credential reassignment or a database restore requires the owner to confirm the impact, including the recovery point and any acknowledged writes requiring reconciliation.
3. Record the rollback actions, deployed SHA, recovery point, reconciliation results and owner decision. Resume writes after the known-good application and recovered data pass their checks.

## Evidence on 10 December 2026

- Latest production deployment is `READY` in `iad1`, with GitHub status Vercel success. A normal unauthenticated `GET https://swdr.vercel.app/` returned `200` and sent `X-Robots-Tag: noindex, nofollow`. `GET /api/team` returned `405`. No production state was exercised or changed.
- The production project's three historical deployments are all Production and `READY`. The deployment URLs returned `302` to an authentication flow. `GET /robots.txt` and `GET /sitemap.xml` returned `404`.
- The new preview project was verified with Vercel Authentication enabled for all deployment URLs. PostgreSQL provisioning through the available Neon connector returned `[HTTP 404] action restricted; reason:"organization is managed by Vercel"`. No preview database was created and no production variables were copied. Marketplace provisioning is required for the existing managed organization. The browser fallback returned a sandbox startup error before opening the dashboard.
- Vercel classified the dedicated project’s first Git deployment as Production while initializing. Deployment `dpl_HPeWfXm7dd62AB1BFD7iVAHLyG9x` was canceled immediately. Existing production SWDR and its domain aliases were unaffected. Subsequent dedicated-project deployments used the Preview target. [First deployment rule](https://vercel.com/docs/deployments/environments#first-deployment)
- Prior candidate Preview `dpl_F7jCmWcLPd96Va3sH6UGMo63akUR` reached `READY` in `iad1` at `cc4b5523388483db6affe1945ca1d857ee0ce26b` from `release/swdr-v1.0.0`. Deployment creation to ready was 34.631 seconds. Vite finished in 9.36 seconds. The signed-out root redirected to Authentication both before and after the smoke credential was revoked. After this preview, the separate production project still served `af56be84280966ab923b592a9990707a87c622db`.
- All 12 protected smoke assertions passed. `/` and `/team` returned `200` with `noindex, nofollow`. The canonical `/about` returned the marketing page with only Vercel Preview’s `noindex`. `/about/`, `/robots.txt`, `/sitemap.xml` and `/api/health` returned `404`. Production-domain indexing awaits a separately approved release. [Vercel preview indexing](https://vercel.com/docs/deployments/environments#are-vercel-preview-deployments-indexed-by-search-engines)
- GET on the team, MCP and Stripe webhook handlers returned `405`. The same-origin team configuration POST returned `503` with `private, no-store` and the expected unconfigured-database response. Hosted team database journeys remain blocked. `/THIRD_PARTY_NOTICES.md` and the Astryx Core `LICENSE` both returned `200` and matched the committed file sizes of 9,114 and 1,077 bytes. A single ephemeral automation credential was used in memory and revoked after verification. [Protected prior candidate Preview](https://swdr-v1-rc-preview-8aiy544lb-kierantrestain-9646s-projects.vercel.app/)
- Final Preview `dpl_wy3wz42FMCat4UsWiHHC7Se6oVTw` reached `READY` in `iad1` at `670cdfced0a364c83de4786b156dc3e58de77775` from `release/swdr-v1.0.0`. Vercel reached `READY` in 36.260 seconds and Vite finished in 11.54 seconds. All 12 protected smoke assertions passed again, including the same notice sizes, marketing and private-route robots headers, and team configuration `503` with `private, no-store`. The temporary credential was revoked and the signed-out root returned `302` afterward. Production continued serving `af56be84280966ab923b592a9990707a87c622db`. [Protected final Preview](https://swdr-v1-rc-preview-jexxtaxmi-kierantrestain-9646s-projects.vercel.app/)
