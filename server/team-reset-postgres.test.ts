import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { Pool } from 'pg';
import { newToken, tokenDigest } from './team-auth';
import { ensureSchema } from './team-migrate';
import { TeamFault } from './team-model';
import { completeReset, recoverWithKey } from './team-reset';
import { runTeamAction } from './team-service';
import type { TeamContext } from './team-service';

const databaseUrl = process.env.SWDR_TEST_DATABASE_URL;

test('password changes and session revocation commit together in PostgreSQL', { skip: !databaseUrl }, async t => {
  const url = new URL(databaseUrl!);
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && /^\/swdr_test_[a-z0-9_]+$/.test(url.pathname));
  const db = new Pool({ connectionString: databaseUrl, allowExitOnIdle: true });
  t.after(() => db.end());
  await ensureSchema(db);

  const accounts = new Map<string, Buffer>();
  const context: TeamContext = { signup: 'open', address: '192.0.2.118' };
  const email = `recovery-${randomBytes(6).toString('hex')}@swdr.test`;
  const initialPassword = 'the lamp burns through the night';
  const newPassword = 'a clean lantern for the crossing';
  const { cookie } = await runTeamAction(db, accounts, { action: 'sign-up', name: 'Pat Writer', email, password: initialPassword }, undefined, context);
  const session = cookie!.split(';')[0].split('=')[1];

  const pendingLink = async () => {
    const token = newToken();
    await db.query("INSERT INTO swdr_team_resets (digest, email, expires_at) VALUES ($1, $2, now() + interval '1 hour')", [tokenDigest(token), email]);
    return token;
  };
  const fault = new Error('Test storage interrupted session revocation.');
  const interrupted = {
    query: db.query.bind(db),
    connect: async () => {
      const client = await db.connect();
      return {
        query: (sql: string, args?: unknown[]) => sql === 'DELETE FROM swdr_team_sessions WHERE email = $1'
          ? Promise.reject(fault) : client.query(sql, args),
        release: () => client.release()
      };
    }
  } as unknown as Pool;
  const guard = (status: number) => (error: unknown) => error instanceof TeamFault && error.status === status;

  const link = await pendingLink();
  const reset = { token: link, password: newPassword };
  await assert.rejects(completeReset(interrupted, reset), fault);
  const stillActive = await runTeamAction(db, accounts, { action: 'session' }, session, context);
  assert.equal((stillActive.data as { email?: string }).email, email);
  const oldSignIn = await runTeamAction(db, accounts, { action: 'sign-in', email, password: initialPassword }, undefined, context);
  assert.ok(oldSignIn.cookie);

  assert.equal(await completeReset(db, reset), email);
  await assert.rejects(runTeamAction(db, accounts, { action: 'session' }, session, context), guard(401));
  await assert.rejects(runTeamAction(db, accounts, { action: 'sign-in', email, password: initialPassword }, undefined, context), guard(401));
  await assert.rejects(completeReset(db, reset), guard(410));
  const newSignIn = await runTeamAction(db, accounts, { action: 'sign-in', email, password: newPassword }, undefined, context);
  assert.ok(newSignIn.cookie);

  const recoveryKey = randomBytes(32).toString('base64url');
  const recoverySettings = { SWDR_RECOVERY_KEY: recoveryKey };
  const recoveryRequest = { email, key: recoveryKey, password: initialPassword };
  const preRecoveryLink = await pendingLink();
  await assert.rejects(recoverWithKey(interrupted, recoveryRequest, context.address, recoverySettings), fault);
  const auth = await runTeamAction(db, accounts, { action: 'sign-in', email, password: newPassword }, undefined, context);
  assert.ok(auth.cookie);
  assert.equal(await recoverWithKey(db, recoveryRequest, context.address, recoverySettings), email);
  await assert.rejects(completeReset(db, { token: preRecoveryLink, password: newPassword }), guard(410));
});
