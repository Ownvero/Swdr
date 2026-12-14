import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import test from 'node:test';
import { LICENCE_DURATION, verifyLicence } from '../src/workspace/licence-proof';
import { effectivePlan, billingEnabled } from './team-billing';
import { issueLicence } from './team-licence';

function keys() {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  return {
    SWDR_LICENCE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
    VITE_SWDR_LICENCE_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
  };
}

test('an offline licence verifies against the pinned public key and expires without disclosing the account email', async () => {
  const env = keys();
  const publicKey = env.VITE_SWDR_LICENCE_PUBLIC_KEY;
  const now = Date.now();
  const token = issueLicence('owner@example.test', env, now);
  assert.equal(await verifyLicence(token, publicKey, now), now + LICENCE_DURATION);
  assert.equal(await verifyLicence(token, publicKey, now + LICENCE_DURATION), undefined);
  assert.equal(await verifyLicence(token, publicKey, now - 300_001), undefined);
  const [body, sig] = token.split('.');
  const decoded = Buffer.from(body, 'base64url').toString();
  assert.doesNotMatch(decoded, /owner|example.test/);
  const forged = Buffer.from(decoded.replace(String(now + LICENCE_DURATION), String(now + 2 * LICENCE_DURATION))).toString('base64url');
  for (const invalid of [forged + '.' + sig, token + '.more', body + '.' + 'A'.repeat(86), 'a.b', '']) {
    assert.equal(await verifyLicence(invalid, publicKey), undefined);
  }
  assert.equal(await verifyLicence(token, keys().VITE_SWDR_LICENCE_PUBLIC_KEY), undefined);
  assert.equal(await verifyLicence(token, ''), undefined);
  assert.throws(() => issueLicence('owner@example.test', {}), /unavailable/);
});

test('hosted permissions require ownership independently of payment configuration', () => {
  for (const env of [{ VERCEL_ENV: 'preview' }, { VERCEL_ENV: 'production' }, { NODE_ENV: 'production' }, { STRIPE_SECRET_KEY: 'sk_test_x' }]) {
    assert.equal(effectivePlan('free', env), 'free');
    assert.equal(effectivePlan('pro', env), 'pro');
    assert.equal(billingEnabled(env), false);
  }
  const preview = { ...keys(), VERCEL_ENV: 'preview', STRIPE_WEBHOOK_SECRET: 'whsec_test' };
  assert.equal(billingEnabled({ ...preview, STRIPE_SECRET_KEY: 'sk_test_x', SWDR_LICENCE_PRIVATE_KEY: undefined }), false);
  assert.equal(billingEnabled({ ...preview, STRIPE_SECRET_KEY: 'sk_test_x', SWDR_LICENCE_PRIVATE_KEY: keys().SWDR_LICENCE_PRIVATE_KEY }), false);
  assert.equal(billingEnabled({ ...preview, STRIPE_SECRET_KEY: 'sk_live_x' }), false);
  assert.equal(billingEnabled({ ...preview, STRIPE_SECRET_KEY: 'sk_test_x' }), true);
});
