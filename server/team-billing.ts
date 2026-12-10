/**
 * Plans. Free accounts get the whole app on their device, one cloud team project and a small AI allowance;
 * SWDR Pro is a one-time lifetime purchase through Stripe Checkout that lifts those limits and adds the
 * Claude/ChatGPT connector. While Stripe is not configured, every account gets Pro limits.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Pool } from 'pg';
import { TeamFault } from './team-model.js';

export type Plan = 'free' | 'pro';
type Env = Record<string, string | undefined>;
const STRIPE_PRODUCT = 'lifetime-pro';
const CHECKOUT_ID = /^cs_[A-Za-z0-9_]{1,252}$/;

export const billingEnabled = (env: Env = process.env) => Boolean(env.STRIPE_SECRET_KEY?.trim());
export const proPrice = (env: Env = process.env) => Number(env.SWDR_PRO_PRICE_PENCE) || 9900;

/** The plan that applies: the stored plan when billing is on, Pro for everyone when it is off. */
export function effectivePlan(stored: string | null | undefined, env: Env = process.env): Plan {
  return !billingEnabled(env) || stored === 'pro' ? 'pro' : 'free';
}

export const LIMITS: Record<Plan, { teamProjects: number; aiPerDay: number; connector: boolean }> = {
  free: { teamProjects: 1, aiPerDay: 10, connector: false },
  pro: { teamProjects: Infinity, aiPerDay: 150, connector: true }
};

export function aiAllowance(plan: Plan, env: Env = process.env): number {
  return plan === 'pro' ? Number(env.SWDR_AI_PRO_LIMIT) || LIMITS.pro.aiPerDay : Number(env.SWDR_AI_DAILY_LIMIT) || LIMITS.free.aiPerDay;
}

export async function storedPlan(db: Pool, email: string): Promise<Plan> {
  const row = await db.query<{ plan: string }>('SELECT plan FROM swdr_team_users WHERE email = $1', [email]);
  return effectivePlan(row.rows[0]?.plan);
}

export function requirePro(plan: Plan, feature: string): void {
  if (plan !== 'pro') throw new TeamFault(402, `${feature} is part of SWDR Pro — a one-time £${(proPrice() / 100).toFixed(0)} lifetime upgrade.`);
}

/** A Stripe Checkout page for the lifetime upgrade. The webhook, not this redirect, grants Pro. */
export async function createCheckout(db: Pool, account: { email: string; name: string; plan?: Plan }, origin: string, env: Env = process.env): Promise<{ url: string }> {
  if (!billingEnabled(env)) throw new TeamFault(503, 'Upgrades are not open yet.');
  if (account.plan === 'pro') throw new TeamFault(409, 'You already own SWDR Pro.');
  const { email } = account;
  // Access-key accounts can exist before a user row has been recorded.
  await db.query('INSERT INTO swdr_team_users (email, name) VALUES ($1, $2) ON CONFLICT DO NOTHING', [email, account.name]);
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
    form.set('line_items[0][price_data][product_data][description]', 'Unlimited team projects, 150 AI requests a day and the Claude/ChatGPT connector, for life.');
  }
  const response = await fetch(`${env.SWDR_STRIPE_API ?? 'https://api.stripe.com'}/v1/checkout/sessions`, {
    method: 'POST', headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form
  });
  const session = await response.json() as { id?: string; url?: string };
  if (!response.ok || typeof session.id !== 'string' || !CHECKOUT_ID.test(session.id) || typeof session.url !== 'string' || !session.url) {
    throw new TeamFault(502, 'Checkout could not start. Try again shortly.');
  }
  await db.query('INSERT INTO swdr_stripe_checkouts (session_id, email) VALUES ($1, $2)', [session.id, email]);
  return { url: session.url };
}

/** Verifies a Stripe webhook signature (t=…,v1=…) over the raw body, with a five-minute tolerance. */
export function verifyStripeSignature(payload: string, header: string | undefined, secret: string, now = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map(part => part.split('=') as [string, string]).filter(([key]) => key === 't'));
  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp) || Math.abs(now / 1000 - timestamp) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest();
  return header.split(',').filter(part => part.startsWith('v1=')).some(part => {
    const given = Buffer.from(part.slice(3), 'hex');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

/** Claims one recorded Checkout and grants the entitlement in the same database statement. */
export async function handleStripeEvent(db: Pool, event: { type?: string; data?: { object?: Record<string, unknown> } }): Promise<string> {
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return 'ignored';
  const session = event.data?.object;
  if (!session || session.mode !== 'payment' || typeof session.id !== 'string' || !CHECKOUT_ID.test(session.id)) return 'ignored';
  const metadata = session.metadata as { plan?: unknown; swdr_product?: unknown } | undefined;
  if (metadata?.plan !== 'pro' || metadata.swdr_product !== STRIPE_PRODUCT) return 'ignored';
  const paid = session.payment_status === 'paid';
  const promotion = session.payment_status === 'no_payment_required' && session.amount_total === 0;
  if (!paid && !promotion) return 'ignored';

  const email = typeof session.client_reference_id === 'string' ? session.client_reference_id.toLowerCase() : '';
  const customer = session.customer_details as { email?: unknown } | undefined;
  // Stripe exposes the prefilled customer_email and, for completed Checkout, the entered details.
  const checkoutEmail = session.customer_email ?? customer?.email;
  if (!email || typeof checkoutEmail !== 'string' || checkoutEmail.toLowerCase() !== email) return 'ignored';

  const result = await db.query(
    `WITH purchase AS (
       UPDATE swdr_stripe_checkouts SET fulfilled_at = now()
       WHERE session_id = $1 AND email = $2 AND fulfilled_at IS NULL
       RETURNING email
     )
     UPDATE swdr_team_users AS account
     SET plan = 'pro', pro_since = COALESCE(account.pro_since, now()), stripe_session = $1
     FROM purchase WHERE account.email = purchase.email AND account.plan <> 'pro'`,
    [session.id, email]
  );
  return result.rowCount ? 'upgraded' : 'ignored';
}
