import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { mergeTeamProjects, validateProject } from '../server/team-model';
import { exportArchive, importArchive } from '../src/interchange/archive';
import { acceptRevision, reviewRevision } from '../src/interchange/reconcile';
import { newBlock, sceneList, sourceFor } from '../src/model';
import { createProject, resolveSource } from '../src/workspace/project';
import { applyScenePlan, boardBeats, moveCard, scenePlan, setupChoices, storylineColor } from '../src/writing/beat-plan';

function fixture() {
  const project = createProject('Between crossings', 'film');
  const doc = project.documents[0];
  doc.blocks = [newBlock('action', 'A memory.'), newBlock('scene', 'INT. CABIN - DAY'), newBlock('action', 'The fog rolls in.'),
    newBlock('scene', 'EXT. SKY - DAY'), newBlock('scene', 'EXT. HARBOUR - NIGHT'), newBlock('action', 'One light.')];
  const scenes = sceneList(doc);
  doc.beats = [
    { id: 'set', title: 'Fog', notes: '', sceneId: scenes[0].id, storyline: 'Signal' },
    { id: 'wait', title: 'A pause', notes: '', setupBeatId: 'set' },
    { id: 'pay', title: 'Lights', notes: '', sceneId: scenes[2].id, setupBeatId: 'wait', storyline: 'Signal' }
  ];
  return { project, doc, scenes };
}

test('beat dependencies exclude indirect cycles and board moves preserve the other inferred acts', () => {
  const { doc } = fixture();
  assert.deepEqual(setupChoices(doc.beats, 'set'), []);
  assert.deepEqual(setupChoices(doc.beats, 'wait').map(item => item.id), ['set']);
  assert.equal(storylineColor('Signal'), storylineColor(' signal '));
  const moved = moveCard(doc.beats, 'pay', 1, 'set');
  assert.deepEqual(moved.map(item => [item.id, item.act]), [['pay', 1], ['set', 1], ['wait', 2]]);
  assert.deepEqual(boardBeats(doc.beats).map(item => item.act), [1, 2, 3]);
  assert.equal(moved[0].setupBeatId, 'wait');
  assert.equal(moveCard(moved, 'pay', 1, 'missing'), moved);
});

test('reviewed scene reordering preserves a preamble, unlinked slots, block IDs, issued sources and prior draft', () => {
  const { project, doc, scenes } = fixture();
  const source = sourceFor(project, doc, { sceneId: scenes[0].id, blockId: scenes[0].blockId });
  doc.beats = moveCard(doc.beats, 'pay', 1, 'set');
  assert.deepEqual(scenePlan(doc)?.changes.map(row => row.index), [0, 2]);
  const result = applyScenePlan(project, doc);
  assert.deepEqual(result.documents[0].blocks.map(row => row.id), [0, 4, 5, 3, 1, 2].map(index => doc.blocks[index].id));
  assert.equal(result.snapshots.length, 1);
  assert.deepEqual(resolveSource(result, source), doc);
  assert.equal(scenePlan(result.documents[0]), undefined);
  assert.throws(() => applyScenePlan(result, doc), /draft changed/);
  for (const next of [{ ...doc, lockedPages: [{ firstBlockId: doc.blocks[1].id, label: '1' }] },
    { ...doc, blocks: [...doc.blocks, { ...newBlock('scene'), sceneId: scenes[1].id }] },
    { ...doc, beats: [...doc.beats, { ...doc.beats[0], id: 'same-scene' }] },
    { ...doc, beats: [...doc.beats, { ...doc.beats[0], id: 'missing-scene', sceneId: 'gone' }] },
    { ...doc, blocks: [newBlock('act', 'ACT I'), ...doc.blocks] }]) {
    assert.ok(scenePlan(next)?.reason);
    const blocked = { ...project, documents: [next] };
    assert.equal(applyScenePlan(blocked, next), blocked);
  }
  assert.equal(scenePlan({ ...doc, kind: 'av' }), undefined);
  assert.equal(scenePlan({ ...doc, kind: 'stageplay' }), undefined);
});

test('thread and setup links survive native restore, imported scene remapping and independent team edits', () => {
  const { project, doc, scenes } = fixture();
  const restored = importArchive(exportArchive(project));
  assert.deepEqual(restored.documents[0].beats, doc.beats);
  const local = structuredClone(project);
  const remote = structuredClone(project);
  local.documents[0].beats[2].storyline = 'Harbour';
  remote.documents[0].beats[2].notes = 'Power cut';
  const merged = mergeTeamProjects(project, local, remote);
  assert.deepEqual(merged.conflicts, []);
  assert.deepEqual(validateProject(merged.project).documents[0].beats[2],
    { ...doc.beats[2], storyline: 'Harbour', notes: 'Power cut' });
  const previous = { ...doc, beats: [], blocks: doc.blocks.map(row => row.sceneId ? { ...row, sceneId: 'old-' + row.sceneId } : row) };
  const accepted = acceptRevision(previous, doc, reviewRevision(previous, doc));
  assert.equal(accepted.beats[2].storyline, 'Signal');
  assert.equal(accepted.beats[2].setupBeatId, 'wait');
  assert.equal(accepted.beats[2].sceneId, 'old-' + scenes[2].id);
  doc.beats[0].storyline = 'a'.repeat(121);
  assert.throws(() => importArchive(exportArchive(project)), /storyline/i);
  assert.throws(() => validateProject(project), /storyline/i);
});
