# Plans, payments, password reset and the connector

## Plans

| | Free | SWDR Pro (lifetime, £99 once) |
| --- | --- | --- |
| Writing, story, production, Creator studio, imports and exports on your device | ✓ | ✓ |
| Cloud team projects with live co-writing | 1 | Unlimited |
| AI partner on the workspace model | 10 a day | 150 a day |
| AI partner with your own key or OpenRouter | ✓ | ✓ |
| Claude and ChatGPT connector | — | ✓ |

While Stripe is not configured, every account has Pro limits. Change the limits with `SWDR_AI_DAILY_LIMIT` (free) and `SWDR_AI_PRO_LIMIT` (Pro), and the price with `SWDR_PRO_PRICE_PENCE` (default `9900`) and `SWDR_PRO_CURRENCY` (default `gbp`), or set `STRIPE_PRICE_ID` to a one-time price you created in Stripe.

## Stripe (lifetime upgrade)

1. In the Stripe Dashboard, copy the **secret key** (use test mode first).
2. **Developers → Webhooks → Add endpoint**: URL `https://<your-domain>/api/stripe-webhook`, events `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Copy the **signing secret**.
3. In Vercel → Settings → Environment Variables add `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (sensitive), then redeploy.
4. Test with card `4242 4242 4242 4242` in test mode: the account menu shows **Pro for life** within a minute.

The signed webhook grants Pro after SWDR matches the original Checkout Session ID and account. It verifies the product and one-time payment mode, then records fulfillment once. Owner-configured promotion codes still apply to the £99 checkout, including a 100% discount. [Stripe Checkout Sessions](https://docs.stripe.com/api/checkout/sessions/object) · [Stripe no-cost orders](https://docs.stripe.com/payments/checkout/no-cost-orders)

Existing Pro entitlements carry over. Ask customers with unpaid links created before this migration to start a new checkout. For a completed older checkout that did not grant Pro, use the signed Stripe records and reconcile the account through support. Refunds and chargebacks currently require manual entitlement reconciliation.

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
