import assert from 'node:assert/strict';
import { test } from 'node:test';
import { zipSync } from 'fflate';
import { createProject } from '../src/workspace/project';
import { exportArchive, importArchive } from '../src/interchange/archive';
import { pack, requiredText, unpack } from '../src/interchange/container';

test('native archives check media integrity and still restore older manifests', () => {
  const project = createProject('Sound', 'film');
  project.assets.push({ id: 'cue', mime: 'text/plain', name: 'Sample', addedAt: project.createdAt,
    dataUrl: 'data:text/plain;base64,' + btoa('123456789') });
  const files = unpack(exportArchive(project));
  const manifest = JSON.parse(requiredText(files, 'manifest.json'));
  assert.equal(manifest.project.assets[0].crc32, 0xcbf43926);
  files['assets/cue'][0] ^= 1;
  assert.throws(() => importArchive(pack(files)), /checksum/);
  files['assets/cue'][0] ^= 1;
  delete manifest.project.assets[0].crc32;
  const archived = pack({ ...files, 'manifest.json': JSON.stringify(manifest) });
  assert.deepEqual(importArchive(archived).assets, project.assets);
  assert.throws(() => importArchive(archived.slice(0, -20)));
});

test('stored ZIP entries cannot declare a different uncompressed size', () => {
  const zip = zipSync({ 'sample.txt': new TextEncoder().encode('Times') }, { level: 0 });
  const offset = Buffer.from(zip).indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  assert(offset > 0);
  zip[offset + 24] = 1;
  assert.throws(() => unpack(zip), /Invalid archive entry length/);
});

test('archives reject malformed inline formatting before reaching the editor', () => {
  const project = createProject('Style', 'film');
  project.documents[0].blocks[0].styles = [{ from: -1, to: 1, style: 'italic' }];
  assert.throws(() => importArchive(exportArchive(project)), /text style offsets/);
});
