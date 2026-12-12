import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toVisibleProject } from '../server/team-model';
import { newBlock, newDocument } from '../src/model';
import { createProject, issueDocument } from '../src/workspace/project';
import { recoverTeamAccess } from '../src/workspace/team-client';
import type { TeamGrant } from '../src/workspace/team-contract';

function setup() {
  const seed = createProject('Ferry', 'series');
  seed.documents[0].blocks.push(newBlock('action', 'The ferry waits.'));
  const second = { id: 'private', season: 1, number: 2, title: 'Restricted episode', synopsis: '' };
  seed.episodes.push(second);
  seed.documents.push(newDocument('Restricted script', 'screenplay', second.id));
  seed.modules = { story: { dossier: 'Restricted production notes' } };
  const { project } = issueDocument(seed, seed.documents[1].id, 'Restricted snapshot');
  const grant: TeamGrant = { email: 'writer@example.test', role: 'editor', episodeIds: null };
  const head = { project, grant, version: 3 };
  const draft = structuredClone(project);
  draft.documents[1].blocks.push(newBlock('action', 'Restricted local edit.'));
  const limited: TeamGrant = { ...grant, role: 'viewer', episodeIds: [project.episodes[0].id] };
  const remote = { project: toVisibleProject(project, limited), grant: limited, version: 4 };
  return { head, draft, remote };
}

test('a role change freezes the latest local draft and never replays the outstanding operation', () => {
  const { head, draft } = setup();
  const pending = { project: structuredClone(draft), version: head.version, operationId: 'old' };
  draft.documents[0].blocks.push(newBlock('action', 'A last word.'));
  const remote = { ...head, grant: { ...head.grant, role: 'viewer' as const } };
  const result = recoverTeamAccess({ head, verifiedAt: 0, pending, draft }, remote);
  assert.deepEqual(result.head, remote);
  assert.equal(result.pending, undefined);
  assert.deepEqual(result.draft, draft);
  assert.deepEqual(result.conflict?.paths, ['access']);
  const otherUser = { ...remote, grant: { ...remote.grant, email: 'another@example.test' } };
  assert.equal(recoverTeamAccess({ head, verifiedAt: 0, draft }, otherUser).draft, undefined);
});

test('a narrower grant keeps only pending scripts that survive the fresh server projection', () => {
  const { head, draft, remote } = setup();
  const previous = { head, verifiedAt: 0, draft };
  const revoked = recoverTeamAccess(previous, remote);
  assert.equal(revoked.conflict, undefined);
  assert.equal(revoked.draft, undefined);
  assert.doesNotMatch(JSON.stringify(revoked), /Restricted/);
  draft.documents[0].blocks.push(newBlock('action', 'A horn sounds.'));
  const recovered = recoverTeamAccess(previous, remote);
  assert.equal(recovered.draft?.documents[0].blocks.at(-1)?.text, 'A horn sounds.');
  assert.equal(recovered.draft?.documents.length, 1);
  assert.deepEqual(recovered.conflict?.latest, remote);
  assert.doesNotMatch(JSON.stringify(recovered), /Restricted/);
});
