# Plans, payments, password reset and the connector

## Internal review

£99 is the proposed one-time software price, pending owner approval. Keep checkout closed until owner approval and separate Stripe test credentials are available. Optional hosting, storage and model inference have their own limits and costs. Never promise lifetime paid services.

| Capability | Free | Pro |
| --- | --- | --- |
| Local writing, portraits, basic planning, PDF, Fountain, project backups and access to your work | Included | Included |
| Advanced intelligence, production tools and specialist workflows | Isolated sample projects | Included |
| Team projects owned on a configured workspace | One | Unlimited |
| Workspace AI requests per day by default | 10 | 150 |
| Hosted AI specialists and Claude or ChatGPT connector | Unavailable | Included with configured services |

Preserve earlier Studio access on existing installations and previous Pro account grants. Local sample or legacy access cannot elevate a server role. [Local features](../src/workspace/entitlements.ts) and [hosted limits](../src/workspace/entitlements.ts) share Free and Pro names. Operator overrides for the workspace AI allowance are `SWDR_AI_DAILY_LIMIT` and `SWDR_AI_PRO_LIMIT`. Set `NODE_ENV=production` on self-hosted installations. Non-Vercel development processes without Stripe retain historical unrestricted hosted limits. Development allowances cannot create signed local licences.

## Activation and restoration

1. Generate a separate ECDSA P-256 key pair for each environment. Run the following in an empty, private operator directory outside the checkout. Keep the private file in the approved secret store. Avoid build logs and shell history containing keys.

   ```sh
   umask 077
   openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:prime256v1 -out signing.pem
   openssl pkcs8 -topk8 -nocrypt -in signing.pem -outform DER | openssl base64 -A > private.b64
   openssl pkey -in signing.pem -pubout -outform DER | openssl base64 -A > public.b64
   ```

2. Set `SWDR_LICENCE_PRIVATE_KEY` to the base64 PKCS#8 private value on the server only. Set `VITE_SWDR_LICENCE_PUBLIC_KEY` to the base64 SPKI public value for both server and client build. Verify the keys match with test accounts before opening checkout. Rebuild the client and coordinate server changes when rotating. Older offline proofs require restoration after a public key change.
3. Sign into the purchasing account and choose **Restore purchase** in Plans. Recovery uses the authenticated account's stored Pro grant, including legacy grants. Forgotten passwords use the account recovery mechanism below. For an unrecognised charge or inaccessible email, verify the receipt and account through approved support before any manual action. Never collect payment card details or passwords.
4. The browser verifies the signed proof against the pinned public key. This candidate caches proof for 90 days from issuance. Opening the app with a cached proof, signing in and reconnecting trigger renewal attempts. A signed-in Free response, successful sign-out or expiry removes access. An expired session may require signing in again. Renewal never charges the user. The offline period is an engineering default subject to owner review. Local files and backups stay available.
5. Protect the browser profile. A copied proof can grant local software access until expiry. It cannot authorise a team request, hosted AI, connector or payment. Revocation on an offline device takes effect at the next authenticated check or proof expiry. A standalone package without the verifier or an account service cannot activate a purchase.

## Stripe test procedure

1. Use an isolated workspace, synthetic accounts, a dedicated Stripe sandbox and the test secret key. Configure an endpoint for `https://<test-host>/api/stripe-webhook` receiving `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `charge.refunded`. Set `STRIPE_SECRET_KEY` and the matching `STRIPE_WEBHOOK_SECRET` on that server. Preview rejects live checkout keys.
2. Check the approved one-off amount, currency and promotion settings in Stripe before submitting a test payment. Existing defaults are `SWDR_PRO_PRICE_PENCE=9900`, `SWDR_PRO_CURRENCY=gbp`. An existing `STRIPE_PRICE_ID` overrides inline pricing. Leave live keys, prices and deployments untouched.
3. Open Plans from a Free test account, continue to Stripe, cancel once, then retry with a [Stripe test payment](https://docs.stripe.com/testing). Verify cancellation stays Free. Confirm delayed payment, a completed payment and any enabled zero-cost promotion separately. Match the signed webhook to the locally recorded session, account, product, payment mode, original subtotal and currency. The return URL alone cannot activate Pro.
4. Verify restoration in a clean profile and after password recovery. Disconnect the origin, reload and inspect the manuscript and production tools. Reconnect and resend the same webhook. Verify one receipt, one grant and stable activation time. Confirm an unrelated account cannot restore the purchase.
5. In the sandbox issue a partial refund followed by a full refund. The full refund matches a payment intent. An independent paid receipt keeps the account active. On the last refund, verify lost connector access, Free status and retained access to writing and project export. A refund delivered before the purchase prevents later activation of that receipt. Verify recovery through a subsequent distinct purchase.
6. For missing delivery, replay the verified event in the Stripe dashboard after confirming the original session exists. Reconcile older receipts missing payment intents, disputed payments, chargebacks and failed refunds through audited operator review. No payment is initiated by the webhook handler.

Run `node --import tsx tests/support/team-postgres.ts node --import tsx --test server/team-plans-postgres.test.ts server/team-licence.test.ts` for local regression coverage. Run `node --import tsx scripts/verify-licence.ts` for the isolated Chromium proof and downgrade test. These use local fixtures and an embedded database. Record separate acceptance for Stripe, mail, the hosted database and provider accounts.

## Resend (password reset)

Resend's free tier (3,000 emails a month, 100 a day at the time of writing) is plenty for password resets.

1. Create a Resend account, **add and verify your domain** (a few DNS records). Until a domain is verified, Resend only delivers to your own address.
2. Create an API key with sending access.
3. In Vercel add `RESEND_API_KEY` (sensitive) and `RESEND_FROM`, for example `SWDR <noreply@yourdomain.com>`, then redeploy.

**Forgot your password?** on the sign-in page sends a link that works once, for one hour. The page answers the same way whether or not an account exists, requests are rate-limited, and finishing a reset signs the account out everywhere else.

## Claude and ChatGPT connector

Open the account menu → **Claude & ChatGPT connector**, choose one cloud team project and select **Create connector link**. A Pro account can have one active link.

- In Claude, open Settings → Connectors → Add custom connector and paste the link.
- In ChatGPT developer mode, create a custom connector, paste the link and choose **No authentication**. The link itself carries the credential.

The connector gives read-only access to the named project, including its scripts and outlines within the episode permissions you had when you created the link. Later permission reductions take effect on the existing link. New episode permissions require a new link. Apply suggestions in SWDR after reviewing them.

Anyone who has the link can read within that scope until the link expires after 30 days. The dialog shows the link when created, then displays the project, expiry and most recent use when reopened. Use **Revoke connector link** to end access immediately or **Replace connector link** to issue a new one. Removing project membership revokes the existing link. A password reset or an operator changing the access key invalidates links issued with that sign-in method.

This release revokes legacy account-wide links during migration and retains their creation, last-use and revocation timestamps. Create a new project link in SWDR and replace the old link in Claude or ChatGPT. The database stores only a digest of each link.
