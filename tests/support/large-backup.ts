// Separate from the default suite because it compresses 20 MiB of incompressible
// payloads and holds two full project copies in memory.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createProject } from '../../src/workspace/project';
import { decryptBackup, encryptBackup } from '../../src/interchange/encrypted-backup';

const project = createProject('Backup test', 'series', '', { seasons: 2, episodesPerSeason: 12 });
const size = 5 * 1024 * 1024;
for (let index = 0; index < 4; index++) {
  project.assets.push({
    id: 'asset-' + index, name: 'Sample ' + index, mime: 'application/octet-stream',
    dataUrl: 'data:application/octet-stream;base64,' + randomBytes(size).toString('base64'), addedAt: project.createdAt
  });
}
const phrase = randomBytes(24).toString('base64');
const bytes = await encryptBackup(project, phrase);
const restored = await decryptBackup(bytes, phrase);
assert.deepEqual(restored, JSON.parse(JSON.stringify(project)));
const abort = new AbortController();
const restore = decryptBackup(bytes, phrase, abort.signal);
abort.abort();
await assert.rejects(restore, { name: 'AbortError' });
console.log(JSON.stringify({
  assets: restored.assets.length, documents: restored.documents.length,
  rawBytes: size * restored.assets.length, encryptedBytes: bytes.length,
  fullRestore: true, interruptedRestoreRejected: true
}));
