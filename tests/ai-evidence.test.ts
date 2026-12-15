import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewMaterial } from '../src/ai/context';
import { newBlock } from '../src/model';
import { createProject } from '../src/workspace/project';

test('evidence, lead-in pages, selected text and statistics share the scene boundary', () => {
  const project = createProject('Tide', 'film', 'Spoiler synopsis');
  project.modules.pitch = { genre: 'Secret allegiance' };
  const doc = project.documents[0];
  doc.blocks = [newBlock('scene', 'INT. BARN - NIGHT'), newBlock('character', 'MISSING'), newBlock('dialogue', 'Outside scene.'),
    newBlock('scene', 'INT. HALL - NIGHT'), newBlock('character', 'NORA'), newBlock('dialogue', 'Keep it lit.'),
    newBlock('note', 'Private note.'), newBlock('scene', 'EXT. SEA - NIGHT'), newBlock('action', 'Secret ending.')];
  const sceneId = doc.blocks[3].sceneId;
  const options = { storyScope: { sceneId }, blockId: doc.blocks[5].id, selectionAnchorId: doc.blocks[1].id, selection: 'Outside scene.' };
  const material = reviewMaterial(project, doc, options);
  assert.match(material.context, /Keep it lit/);
  assert.doesNotMatch(material.context, /BARN|MISSING|Outside|Secret|Private|Spoiler/);
  assert.doesNotMatch(material.original, /BARN|MISSING|Outside|Secret|Private|Spoiler/);
  assert.ok(material.evidence.some(item => item.source.blockId === doc.blocks[5].id));
  for (const entry of material.evidence) {
    assert.ok(material.context.includes(entry.tag));
    assert.equal(entry.source.sceneId, sceneId);
  }
  assert.equal(reviewMaterial(project, doc, { ...options, boundary: 'selection' }).context, '');
  assert.equal(reviewMaterial(project, doc, { ...options, boundary: 'none' }).context, '');
  const selected = reviewMaterial(project, doc, { ...options, boundary: 'selection', selection: 'Keep it', selectionAnchorId: doc.blocks[5].id });
  assert.match(selected.context, /Keep it/);
  assert.doesNotMatch(selected.context, /lit|NORA|Tide|HALL/);
  assert.equal(selected.evidence.length, 1);
  const pages = reviewMaterial(project, doc, { storyScope: { sceneId }, boundary: 'pages' });
  assert.equal(pages.evidence.length, 3);
  assert.match(pages.context, /Keep it lit/);
  assert.doesNotMatch(pages.context, /BARN|MISSING|Outside|Secret|Private|Spoiler/);
  const unknown = reviewMaterial(project, doc, { storyScope: { sceneId: 'missing' }, boundary: 'pages' });
  assert.equal(unknown.context, '');
  const later = reviewMaterial(project, doc, { ...options, blockId: doc.blocks[8].id });
  assert.equal(later.evidence.length, 0);
  assert.equal(later.original, '');
  assert.doesNotMatch(later.context, /Secret/);
});

test('script coverage discloses truncation and never offers an omitted passage as evidence', () => {
  const project = createProject('Harbour', 'film', '');
  const doc = project.documents[0];
  doc.blocks = [newBlock('scene', 'EXT. HARBOUR - DAY'), newBlock('action', 'Tide '.repeat(10_100)), newBlock('action', 'Omitted ending.')];
  const review = reviewMaterial(project, doc, { boundary: 'pages' });
  assert.ok(review.context.length <= 50_000);
  assert.match(review.context, /Later lines were omitted/);
  assert.doesNotMatch(review.context, /Tide|Omitted ending/);
  assert.deepEqual(review.evidence.map(item => item.source.blockId), [doc.blocks[0].id]);
  assert.doesNotMatch(review.original, /Tide|Omitted ending/);
});

test('only approved, in-scope canon is available to the partner when a draft changes', () => {
  const project = createProject('Harbour', 'film', '');
  const doc = project.documents[0];
  doc.blocks = [newBlock('scene', 'EXT. BEACH - DAY'), newBlock('action', 'An early clue.')];
  const source = { projectId: project.id, documentId: doc.id, revisionId: doc.revisionId, sceneId: doc.blocks[0].sceneId, blockId: doc.blocks[1].id };
  const point = { id: 'point', kind: 'event', title: 'Unapproved interpretation', detail: '', participants: [], storyOrder: 1, source };
  const draft = { characters: [], points: [point], exceptions: [] };
  project.modules.story = { schema: 1, draft, canon: [] };
  const options = { approvedOnly: true, blockId: doc.blocks[1].id };
  assert.doesNotMatch(reviewMaterial(project, doc, options).context, /Unapproved/);
  const snapshot = { ...draft, points: [{ ...point, title: 'Approved history' }] };
  const approved = { ...project, modules: { story: { schema: 1, draft, canon: [{ id: 'snapshot', data: snapshot }] } } };
  const material = reviewMaterial(approved, doc, options);
  assert.match(material.context, /Approved history/);
  assert.doesNotMatch(material.context, /Unapproved/);
  assert.ok(material.evidence.some(item => item.source.blockId === doc.blocks[1].id));
});

test('current scene excludes a selection extending into an earlier scene even without a scope filter', () => {
  const project = createProject('Tide', 'film', '');
  const doc = project.documents[0];
  doc.blocks = [newBlock('scene', 'EXT. HARBOUR - NIGHT'), newBlock('action', 'A private goodbye.'),
    newBlock('scene', 'INT. HALL - DAY'), newBlock('action', 'The door opens.')];
  const selection = 'A private goodbye. INT. HALL - DAY The door opens.';
  const caret = { blockId: doc.blocks[3].id, selectionAnchorId: doc.blocks[1].id, selection };
  assert.match(reviewMaterial(project, doc, { ...caret, boundary: 'selection' }).context, /private goodbye/);
  const current = reviewMaterial(project, doc, { ...caret, boundary: 'scene' });
  assert.match(current.context, /The door opens/);
  assert.doesNotMatch(current.context, /private goodbye/);
  assert.deepEqual(current.evidence.map(item => item.source.blockId), doc.blocks.slice(2).map(block => block.id));
});
