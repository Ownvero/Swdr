import { strict as assert } from 'node:assert';
import { createDecipheriv, pbkdf2Sync } from 'node:crypto';
import { test } from 'node:test';
import { exportArchive } from '../src/interchange/archive';
import { MAX_FILE_BYTES } from '../src/interchange/container';
import { decryptBackup, encryptBackup } from '../src/interchange/encrypted-backup';
import { readImport } from '../src/interchange/intake';
import { newId } from '../src/model';
import { createProject, issueDocument } from '../src/workspace/project';
import { onePixelPng } from './support/fixtures';

const phrase = 'Café window, three lamps.';

test('SWDRX v1 opens independently with the published parameters and restores through normal archive validation', async () => {
  const original = createProject('The final signal', 'series', '', { seasons: 2, episodesPerSeason: 2 });
  original.assets.push({ id: newId(), name: 'still.png', mime: 'image/png',
    addedAt: original.createdAt, dataUrl: 'data:image/png;base64,' + onePixelPng });
  const { project } = issueDocument(original, original.documents[0].id, 'First issue');
  const plain = exportArchive(project);
  const sealed = Buffer.from(await encryptBackup(project, phrase));
  assert.equal(sealed.length, plain.length + 53);
  assert.equal(sealed.subarray(0, 8).toString(), 'SWDRLOCK');
  assert.equal(sealed[8], 1);
  const key = pbkdf2Sync(phrase, sealed.subarray(9, 25), 600_000, 32, 'sha256');
  const decipher = createDecipheriv('aes-256-gcm', key, sealed.subarray(25, 37));
  decipher.setAAD(sealed.subarray(0, 37));
  decipher.setAuthTag(sealed.subarray(-16));
  const unsealed = Buffer.concat([decipher.update(sealed.subarray(37, -16)), decipher.final()]);
  assert.deepEqual(unsealed, Buffer.from(plain));
  const encrypted = await readImport('copy.SWDRX', sealed, 'screenplay', undefined, phrase.normalize('NFD'));
  const legacy = await readImport('copy.swdr', plain, 'screenplay');
  assert.deepEqual(encrypted, legacy);
  assert.deepEqual(encrypted, { type: 'archive', project: JSON.parse(JSON.stringify(project)) });
});

test('backups are randomised and reject a wrong key, damaged data, a stale version and cancellation', async () => {
  const project = createProject('Blue harbour', 'film');
  const bytes = await encryptBackup(project, phrase);
  const next = await encryptBackup(project, phrase);
  assert.notDeepEqual(bytes.slice(9, 25), next.slice(9, 25));
  assert.notDeepEqual(bytes.slice(25, 37), next.slice(25, 37));
  await assert.rejects(decryptBackup(bytes, 'wrong passphrase'), /passphrase or.*damaged/i);
  for (const index of [9, 25, 37, bytes.length - 1]) {
    const changed = bytes.slice();
    changed[index] ^= 1;
    await assert.rejects(decryptBackup(changed, phrase), /passphrase or.*damaged/i);
  }
  const unsupported = bytes.slice();
  unsupported[8]++;
  await assert.rejects(decryptBackup(unsupported, phrase), /version/i);
  await assert.rejects(decryptBackup(bytes.slice(0, 40), phrase), /invalid/i);
  await assert.rejects(decryptBackup(new Uint8Array(MAX_FILE_BYTES + 54), phrase), /limit/i);
  await assert.rejects(encryptBackup(project, 'too short'), /12 characters/);
  await assert.rejects(readImport('copy.swdrx', bytes, 'screenplay'), /passphrase/);
  const controller = new AbortController();
  const opening = decryptBackup(bytes, phrase, controller.signal);
  controller.abort();
  await assert.rejects(opening, { name: 'AbortError' });
});
