import { createHash, createPrivateKey, createPublicKey, sign } from 'node:crypto';
import type { Pool } from 'pg';
import { LICENCE_DURATION, LICENCE_SCOPE } from '../src/workspace/licence-proof.js';
import { TeamFault } from './team-model.js';

function privateKey(encoded: string | undefined) {
  const key = createPrivateKey({ format: 'der', type: 'pkcs8', key: Buffer.from(encoded ?? '', 'base64') });
  if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1') throw new Error();
  return key;
}

/** Do not sell a licence that the configured client build cannot verify. */
export function signingReady(env: Record<string, string | undefined>): boolean {
  if (!env.SWDR_LICENCE_PRIVATE_KEY || !env.VITE_SWDR_LICENCE_PUBLIC_KEY) return false;
  try {
    const key = createPublicKey(privateKey(env.SWDR_LICENCE_PRIVATE_KEY));
    return key.export({ type: 'spki', format: 'der' }).toString('base64') === env.VITE_SWDR_LICENCE_PUBLIC_KEY.trim();
  } catch { return false; }
}

export function issueLicence(email: string, env: Record<string, string | undefined> = process.env, issued = Date.now()): string {
  try {
    const key = privateKey(env.SWDR_LICENCE_PRIVATE_KEY);
    const body = Buffer.from(JSON.stringify({
      scope: LICENCE_SCOPE,
      subject: createHash('sha256').update(email.toLowerCase()).digest('hex'),
      issued, expires: issued + LICENCE_DURATION
    })).toString('base64url');
    const signature = sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' });
    return body + '.' + signature.toString('base64url');
  } catch {
    throw new TeamFault(503, 'Offline licences are unavailable on this workspace. Your purchase record is unchanged.');
  }
}

/** Restore from the account, including older Pro grants with no Stripe receipt.
 * Development allowances and user-provided email addresses are never sufficient. */
export async function purchaseLicence(db: Pool, email: string) {
  const account = await db.query('SELECT plan FROM swdr_team_users WHERE email = $1', [email]);
  return account.rows[0]?.plan === 'pro' ? { plan: 'pro', licence: issueLicence(email) } : { plan: 'free' };
}
