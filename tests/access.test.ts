import test from 'node:test';
import assert from 'node:assert/strict';
import { canUse, FEATURES, type Feature } from '../src/workspace/features';
import { HOSTED_LIMITS } from '../src/workspace/entitlements';

test('writing and recovery remain accessible with any local licence, including after a downgrade', () => {
  for (const mode of ['free', 'pro', 'demo', 'studio'] as const) {
    for (const key of ['writing', 'safety', 'characters', 'outline', 'interchange'] as const) {
      assert.equal(canUse(mode, key), true);
    }
  }
  for (const key of Object.keys(FEATURES) as Feature[]) {
    assert.equal(canUse('pro', key), true);
    assert.equal(canUse('free', key), FEATURES[key][0] === 'free');
  }
});

test('existing Studio profiles and examples keep local workflows without granting hosted permissions', () => {
  for (const mode of ['demo', 'studio'] as const) {
    for (const key of ['production', 'revisions', 'intelligence', 'casting', 'fdx', 'editorial', 'creator'] as const) {
      assert.equal(canUse(mode, key), true);
    }
    assert.equal(canUse(mode, 'specialists'), false);
  }
  assert.equal(HOSTED_LIMITS.free.connector, false);
  assert.equal(HOSTED_LIMITS.pro.connector, true);
});
