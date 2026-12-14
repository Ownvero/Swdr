import type { Pool } from 'pg';
import type { TeamAccount } from '../src/workspace/team-contract.js';
import { assertNotThrottled, recordAttempt, signInRules, tokenDigest, verifyPassword } from './team-auth.js';
import type { PasswordHash } from './team-auth.js';
import { transaction } from './team-db.js';
import { emailField, TeamFault, textField } from './team-model.js';

/**
 * Close a password identity. Shared projects and their history belong to the
 * remaining team. Never cascade into a checkout or leave a project ownerless.
 */
export async function deleteAccount(pool: Pool, account: TeamAccount, hasAccessKey: boolean,
  request: Record<string, unknown>, session: string, address: string): Promise<void> {
  const { email } = account;
  if (account.method !== 'password' || hasAccessKey) {
    throw new TeamFault(409, 'Ask the workspace operator to retire your access key before deleting this account.');
  }
  if (emailField(request.email) !== email) throw new TeamFault(400, 'Enter your signed-in email address to confirm deletion.');
  const password = textField(request.password, 'password', 1024, true);
  const rules = signInRules(email, address);
  await assertNotThrottled(pool, rules);
  const { rows: [credential] } = await pool.query<PasswordHash>(
    'SELECT scheme, salt, hash FROM swdr_team_credentials WHERE email = $1', [email]);
  if (!await verifyPassword(password, credential) || !credential) {
    await recordAttempt(pool, rules);
    throw new TeamFault(403, 'Enter your current password to delete this account.');
  }
  await transaction(pool, async db => {
    // Recheck the password version and this session after the expensive derivation.
    const identity = await db.query<{ plan: string; pro_since: Date | null; stripe_session: string | null }>(
      `SELECT u.plan, u.pro_since, u.stripe_session FROM swdr_team_users u
       JOIN swdr_team_credentials c ON c.email = u.email
       JOIN swdr_team_sessions s ON s.email = u.email
       WHERE u.email = $1 AND c.scheme = $2 AND c.salt = $3 AND c.hash = $4
       AND s.digest = $5 AND s.expires_at > now() AND s.method = 'password' FOR UPDATE OF u, c, s`,
      [email, credential.scheme, credential.salt, credential.hash, tokenDigest(session)]);
    const user = identity.rows[0];
    if (!user) throw new TeamFault(401, 'Sign in again before deleting your account.');
    const purchases = await db.query('SELECT 1 FROM swdr_stripe_checkouts WHERE email = $1 LIMIT 1', [email]);
    if (user.plan !== 'free' || user.pro_since || user.stripe_session || purchases.rowCount) {
      throw new TeamFault(409, 'Contact the workspace operator to preserve your purchase and payment records before closing this account.');
    }

    // Serialize with membership changes and other co-owners leaving at the same time.
    await db.query(
      `SELECT p.id FROM swdr_team_projects p JOIN swdr_team_grants g ON g.project_id = p.id
       WHERE g.email = $1 ORDER BY p.id FOR UPDATE OF p`, [email]);
    const soleOwner = await db.query(
      `SELECT 1 FROM swdr_team_grants g WHERE g.email = $1 AND g.role = 'owner' AND NOT EXISTS (
         SELECT 1 FROM swdr_team_grants other WHERE other.project_id = g.project_id AND other.email <> g.email
         AND other.role = 'owner' AND other.episode_ids IS NULL) LIMIT 1`, [email]);
    if (soleOwner.rowCount) throw new TeamFault(409, 'Give another member whole-project owner access to each of your projects first.');

    await db.query('DELETE FROM swdr_team_sessions WHERE email = $1', [email]);
    await db.query('DELETE FROM swdr_team_resets WHERE email = $1', [email]);
    await db.query('DELETE FROM swdr_mcp_tokens WHERE email = $1', [email]);
    await db.query('DELETE FROM swdr_team_reviews WHERE issuer = $1', [email]);
    await db.query('DELETE FROM swdr_team_invitations WHERE email = $1 OR accepted_by = $1 OR invited_by = $1', [email]);
    await db.query('DELETE FROM swdr_team_presence WHERE email = $1', [email]);
    await db.query('DELETE FROM swdr_team_grants WHERE email = $1', [email]);
    await db.query('DELETE FROM swdr_ai_usage WHERE email = $1', [email]);
    await db.query("UPDATE swdr_team_notes SET author = 'Deleted member' WHERE author = $1", [email]);
    await db.query("UPDATE swdr_team_lines SET author = 'Deleted member' WHERE author = $1", [email]);
    await db.query("UPDATE swdr_team_operations SET email = 'Deleted member' WHERE email = $1", [email]);
    await db.query('DELETE FROM swdr_team_users WHERE email = $1', [email]);
  });
}
