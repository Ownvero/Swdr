# Private workspace security and migration

## Upgrade checklist

1. Drain pending edits and keep a separate backup. Test this release and a restore on a disposable database before switching application versions. The schema adds nullable session key versions and review issuers plus default-false episode visibility flags for line history and feedback. There is no destructive backfill.
2. Ask access-key users to sign in again. A key session now checks a fingerprint of the configured key on every authenticated request. Unversioned sessions and rotated or removed keys fail closed. Password sign-in remains separate.
3. Reissue active guest review links. Earlier links have no verifiable issuer. A current owner can generate a new link from an issued snapshot. Removing or demoting its issuer ends the link permanently. Feedback and history created before the migration stay available to whole-project members. Earlier rows cannot prove that quoted text came from a shareable line.
4. Roll back with the database backup and prior server build in isolation if needed. Older server code lacks these projection and revocation checks. Keep team endpoints offline until equivalent controls are in place.

## Account closure

Close any synced script by choosing **Projects**. In the Team projects account menu choose **Delete team account**. Confirm the signed-in email and current password. The normal sign-in throttle also covers confirmation. Pending edits prevent sign-out and closure. The transaction checks the current session and password version, locks membership changes, then removes credentials, sessions, resets, grants, invitations, issued review links, presence, connector links and AI usage. It replaces author identifiers on feedback, line changes and saved-operation records with “Deleted member”. The browser clears its team cache and signals other open team tabs.

Local projects, prior exports, authored content in shared manuscripts, issued versions, short-lived abuse-prevention digests, infrastructure logs and backups can remain. This is account closure, not a guarantee of complete erasure from every copy.

- **Only owner** — Assign another member whole-project Owner and confirm they can open the project first.
- **Operator key** — Add a password if necessary. The operator must retire the key, deploy the changed configuration and verify old sessions no longer work. Sign in with the password.
- **Purchase history, pending checkout or Pro** — Automated deletion stops. An operator must verify identity and resolve open checkouts, purchase restoration, customer consent and the approved financial retention policy before closing a paid identity. Never delete a customer row directly. Checkout rows are foreign-key dependent.
- **Shared devices** — Export any work that must remain on the device before changing browser profiles. Clear personal AI keys separately in AI accounts. Use separate profiles for different people.

## What leaves the workspace

Guest reviews carry the displayed script or timed AV rows, issue label, dates, document title and identifiers. They omit private Note paragraphs, comments, alternate lines, title-page details, outline text and photos. Episode grants omit other episodes, project modules, private Note paragraphs, script comments and unrelated assets. A portrait reused as an AV frame stays out of the episode asset list. Scoped writers should use Feedback to discuss a script. Whole-project writers retain their private annotations across scoped edits. An episode's script, outline, titles and writer-supplied free text may still contain spoilers. Review them before inviting a collaborator.

The client separates feedback and line-history responses by project, user, role and episode scope. Losing access removes the editor, export actions and saved team draft on the next successful permission check. Open tabs receive sign-out and revocation notices through BroadcastChannel where available. Offline revocation cannot recall previously delivered data, independently saved exports, screenshots or content held by a disconnected browser. The existing 12-hour offline resume window and same-origin browser storage still require a trusted device.

Hosted AI validates the exact payer and model against the provider list, then checks limits before inference. Every mode retains its normal editorial perspective on a Free account. Selecting another specialist requires the hosted specialist permission. Workspace and personal accounts remain distinct. Provider requests reject redirects. Operators must still review each configured endpoint, reserve adequate costs, test cancellation and confirm provider retention and model permissions before enabling inference.

## Local verification

Run in a checkout with the shared entitlement registry and account API installed.

```sh
node --import tsx tests/support/team-postgres.ts node --import tsx --test --test-concurrency=2 server/team-model.test.ts server/team-accounts.test.ts server/team-accounts-postgres.test.ts server/team-postgres.test.ts server/team-ai.test.ts server/team-ai-budget.test.ts tests/team-access.test.ts tests/api-esm.test.ts
npm run build
SWDR_BROWSER_DIST=dist npx playwright test tests/team-accounts.spec.ts tests/team-signout.spec.ts tests/ai-partner.spec.ts --project=chromium --workers=1
```

The account and collaboration suites use loopback PostgreSQL. Browser account checks use a local HTTPS server. The AI tests use local provider fixtures and the sign-out error path uses intercepted responses. These checks do not attest to hosted service configuration, delivery of real email, payment reconciliation or provider approval. Consult the acceptance matrix for source-matched results.
