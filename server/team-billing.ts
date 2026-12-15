/** Stripe grants lifetime local software ownership. Hosted limits are a separate policy. */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { Pool } from 'pg';
import { HOSTED_LIMITS as LIMITS } from '../src/workspace/entitlements.js';
import type { Plan } from '../src/workspace/entitlements.js';
import { signingReady } from './team-licence.js';
import { transaction } from './team-db.js';
import { TeamFault } from './team-model.js';

export { LIMITS };
export type { Plan };
type Env = Record<string, string | undefined>;
const STRIPE_PRODUCT = 'lifetime-pro';
const CHECKOUT_ID = /^cs_[A-Za-z0-9_]{1,252}$/;

export const billingEnabled = (env: Env = process.env) =>
  Boolean(env.STRIPE_SECRET_KEY?.trim() && env.STRIPE_WEBHOOK_SECRET?.trim())
  && (env.VERCEL_ENV !== 'preview' || /^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY!.trim()))
  && signingReady(env);
export const proPrice = (env: Env = process.env) => Number(env.SWDR_PRO_PRICE_PENCE) || 9900;

/** Retain unrestricted unbilled development workspaces. A missing Stripe key never elevates
 * a production or preview account and no development allowance can produce a signed licence. */
export function effectivePlan(stored: string | null | undefined, env: Env = process.env): Plan {
  const development = !env.VERCEL_ENV && env.NODE_ENV !== 'production' && !env.STRIPE_SECRET_KEY?.trim();
  return development || stored === 'pro' ? 'pro' : 'free';
}

export function aiAllowance(plan: Plan, env: Env = process.env): number {
  return plan === 'pro' ? Number(env.SWDR_AI_PRO_LIMIT) || LIMITS.pro.aiPerDay : Number(env.SWDR_AI_DAILY_LIMIT) || LIMITS.free.aiPerDay;
}

export async function storedPlan(db: Pool, email: string): Promise<Plan> {
  const row = await db.query<{ plan: string }>('SELECT plan FROM swdr_team_users WHERE email = $1', [email]);
  return effectivePlan(row.rows[0]?.plan);
}

export function upgradeRequired(feature: string): never {
  throw new TeamFault(402, `${feature} is part of SWDR Pro — a one-time £${(proPrice() / 100).toFixed(0)} lifetime upgrade.`);
}

/** A Stripe Checkout page for the lifetime upgrade. The webhook, not this redirect, grants Pro. */
export async function createCheckout(db: Pool, account: { email: string; name: string; plan?: Plan; method?: string }, origin: string, env: Env = process.env): Promise<{ url: string }> {
  if (!billingEnabled(env)) throw new TeamFault(503, 'Upgrades are not open yet.');
  if (account.plan === 'pro') throw new TeamFault(409, 'You already own SWDR Pro.');
  const { email } = account;
  // Access-key accounts can exist before a user row has been recorded.
  if (account.method === 'access-key') {
    await db.query('INSERT INTO swdr_team_users (email, name) VALUES ($1, $2) ON CONFLICT DO NOTHING', [email, account.name]);
  }
  const form = new URLSearchParams({
    mode: 'payment',
    customer_email: email,
    client_reference_id: email,
    success_url: `${origin}/#team?upgraded=1`,
    cancel_url: `${origin}/#team`,
    'line_items[0][quantity]': '1',
    'metadata[plan]': 'pro',
    'metadata[swdr_product]': STRIPE_PRODUCT,
    'payment_intent_data[metadata][plan]': 'pro',
    allow_promotion_codes: 'true'
  });
  if (env.STRIPE_PRICE_ID?.trim()) form.set('line_items[0][price]', env.STRIPE_PRICE_ID.trim());
  else {
    form.set('line_items[0][price_data][currency]', (env.SWDR_PRO_CURRENCY || 'gbp').toLowerCase());
    form.set('line_items[0][price_data][unit_amount]', String(proPrice(env)));
    form.set('line_items[0][price_data][product_data][name]', 'SWDR Pro — lifetime');
    form.set('line_items[0][price_data][product_data][description]', 'One-time software purchase. Hosted services and AI usage have separate limits.');
  }
  // A double click or an ambiguous retry within the same ten-minute window reuses Stripe's result.
  const idempotency = createHash('sha256').update(form.toString()).update(String(Math.floor(Date.now() / 600_000))).digest('hex');
  const response = await fetch(`${env.SWDR_STRIPE_API ?? 'https://api.stripe.com'}/v1/checkout/sessions`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
    headers: { 'Idempotency-Key': idempotency, Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form
  });
  const session = await response.json() as { id?: string; url?: string; amount_subtotal?: number; currency?: string };
  if (!response.ok || typeof session.id !== 'string' || !CHECKOUT_ID.test(session.id) || typeof session.url !== 'string'
    || !session.url.startsWith('https://') || !Number.isSafeInteger(session.amount_subtotal) || !session.amount_subtotal || session.amount_subtotal < 0
    || !session.currency || !/^[a-z]{3}$/.test(session.currency)) {
    throw new TeamFault(502, 'Checkout could not start. Try again shortly.');
  }
  const saved = await db.query(
    `INSERT INTO swdr_stripe_checkouts (session_id, email, subtotal, currency) VALUES ($1, $2, $3, $4)
     ON CONFLICT (session_id) DO UPDATE SET session_id = EXCLUDED.session_id
     WHERE swdr_stripe_checkouts.email = EXCLUDED.email AND swdr_stripe_checkouts.fulfilled_at IS NULL
       AND swdr_stripe_checkouts.refunded_at IS NULL`,
    [session.id, email, session.amount_subtotal, session.currency]
  );
  if (!saved.rowCount) throw new TeamFault(409, 'Check your current plan before starting another payment.');
  return { url: session.url };
}

/** Verifies a Stripe webhook signature (t=…,v1=…) over the raw body, with a five-minute tolerance. */
export function verifyStripeSignature(payload: string, header: string | undefined, secret: string, now = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map(part => part.split('=') as [string, string]).filter(([key]) => key === 't'));
  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp) || Math.abs(now / 1000 - timestamp) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest();
  return header.split(',').filter(part => /^v1=[0-9a-f]{64}$/i.test(part)).some(part => {
    const given = Buffer.from(part.slice(3), 'hex');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

const PAYMENT_ID = /^pi_[A-Za-z0-9_]{1,252}$/;
const PAYMENT_LOCK = 0x5344_5204;

/** Duplicate events and asynchronous payments can race with refunds. Use the same payment
 * lock for both directions, then lock the account so separate purchases cannot clobber it. */
async function refundPayment(pool: Pool, charge: Record<string, unknown>) {
  const intent = charge.payment_intent;
  if (typeof intent !== 'string' || !PAYMENT_ID.test(intent) || charge.refunded !== true
    || typeof charge.amount !== 'number' || charge.amount <= 0 || charge.amount_refunded !== charge.amount) return 'ignored';
  return transaction(pool, async db => {
    await db.query('SELECT pg_advisory_xact_lock($1, hashtext($2))', [PAYMENT_LOCK, intent]);
    const saved = await db.query(
      'INSERT INTO swdr_stripe_refunds (payment_intent) VALUES ($1) ON CONFLICT DO NOTHING', [intent]
    );
    if (!saved.rowCount) return 'ignored';
    const account = await db.query(
      `SELECT u.email, u.plan, u.stripe_session, p.session_id
       FROM swdr_team_users u JOIN swdr_stripe_checkouts p ON p.email = u.email
       WHERE p.payment_intent = $1 FOR UPDATE OF u`, [intent]
    );
    const owner = account.rows[0];
    if (!owner) return 'recorded';
    await db.query('UPDATE swdr_stripe_checkouts SET refunded_at = now() WHERE payment_intent = $1', [intent]);
    // A manual grant or a separate receipt is never revoked by this charge.
    if (owner.plan !== 'pro' || owner.stripe_session !== owner.session_id) return 'recorded';
    const remaining = await db.query(
      `SELECT session_id FROM swdr_stripe_checkouts
       WHERE email = $1 AND fulfilled_at IS NOT NULL AND refunded_at IS NULL
       ORDER BY fulfilled_at, session_id LIMIT 1`, [owner.email]
    );
    if (remaining.rowCount) {
      await db.query('UPDATE swdr_team_users SET stripe_session = $2 WHERE email = $1', [owner.email, remaining.rows[0].session_id]);
      return 'retained';
    }
    await db.query("UPDATE swdr_team_users SET plan = 'free', pro_since = NULL, stripe_session = NULL WHERE email = $1", [owner.email]);
    await db.query('UPDATE swdr_mcp_tokens SET revoked_at = now() WHERE email = $1 AND revoked_at IS NULL', [owner.email]);
    return 'refunded';
  });
}

export async function handleStripeEvent(pool: Pool, event: { type?: string; data?: { object?: Record<string, unknown> } }): Promise<string> {
  const session = event.data?.object;
  if (!session) return 'ignored';
  if (event.type === 'charge.refunded') return refundPayment(pool, session);
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return 'ignored';
  if (session.mode !== 'payment' || typeof session.id !== 'string' || !CHECKOUT_ID.test(session.id)) return 'ignored';
  const metadata = session.metadata as { plan?: unknown; swdr_product?: unknown } | undefined;
  if (metadata?.plan !== 'pro' || metadata.swdr_product !== STRIPE_PRODUCT) return 'ignored';
  const intent = session.payment_intent;
  const paid = session.payment_status === 'paid' && typeof intent === 'string' && PAYMENT_ID.test(intent)
    && typeof session.amount_total === 'number' && session.amount_total > 0;
  const promotion = session.payment_status === 'no_payment_required' && session.amount_total === 0 && intent == null;
  if (!paid && !promotion) return 'ignored';

  const email = typeof session.client_reference_id === 'string' ? session.client_reference_id.toLowerCase() : '';
  const customer = session.customer_details as { email?: unknown } | undefined;
  const checkoutEmail = session.customer_email ?? customer?.email;
  if (!email || typeof checkoutEmail !== 'string' || checkoutEmail.toLowerCase() !== email) return 'ignored';

  return transaction(pool, async db => {
    if (intent) await db.query('SELECT pg_advisory_xact_lock($1, hashtext($2))', [PAYMENT_LOCK, intent]);
    await db.query('SELECT email FROM swdr_team_users WHERE email = $1 FOR UPDATE', [email]);
    // A promotion changes the total. Bind the undiscounted subtotal and currency recorded at checkout.
    // Existing sessions from older builds have neither field and remain eligible.
    const claim = await db.query(
      `UPDATE swdr_stripe_checkouts
       SET payment_intent = $3, fulfilled_at = now(),
           refunded_at = (SELECT refunded_at FROM swdr_stripe_refunds WHERE payment_intent = $3)
       WHERE session_id = $1 AND email = $2 AND fulfilled_at IS NULL AND refunded_at IS NULL
         AND (subtotal IS NULL OR subtotal = $4) AND (currency IS NULL OR currency = $5)
       RETURNING refunded_at`,
      [session.id, email, intent ?? null, session.amount_subtotal, session.currency]
    );
    if (!claim.rowCount || claim.rows[0].refunded_at) return 'ignored';
    const result = await db.query(
      `UPDATE swdr_team_users SET plan = 'pro', pro_since = COALESCE(pro_since, now()), stripe_session = $1
       WHERE email = $2 AND plan <> 'pro'`, [session.id, email]
    );
    return result.rowCount ? 'upgraded' : 'ignored';
  });
}
