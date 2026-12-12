import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { newBlock, newDocument } from '../src/model';
import { createProject } from '../src/workspace/project';
import { formatIssues, languageIssues, scriptForTools } from '../src/writing/script-insights';

test('English review flags likely mistakes in the exact passage without rewriting dialogue or notes', () => {
  const document = newDocument('Test', 'screenplay');
  const line = newBlock('action', 'She opens teh door. They is waiting by the the exit.');
  document.blocks = [
    line, newBlock('dialogue', 'They is here.'), newBlock('note', 'teh the the'),
    newBlock('action', 'He would of course understand that that had happened.'),
    newBlock('action', 'He had had enough. A university, an hour, a unique idea.')
  ];
  const before = structuredClone(document);
  const issues = languageIssues(document);
  assert.deepEqual(issues.map(issue => [issue.blockId, issue.category]), [
    [line.id, 'Spelling'], [line.id, 'Grammar'], [line.id, 'Grammar']
  ]);
  assert.deepEqual(issues.map(issue => line.text.slice(issue.from, issue.to)), ['teh', 'They is', 'the the']);
  assert.ok(issues.every(issue => issue.message.includes('“')));
  assert.deepEqual(document, before);
});

test('continuity suggestions link both sources and distinguish names, locations and prose', () => {
  const document = newDocument('Test', 'screenplay');
  const a = newBlock('scene', 'INT. WATCH TOWER - DAY');
  const b = newBlock('scene', 'EXT. WATCHTOWER - NIGHT');
  const c = newBlock('action', 'A flash of colour.');
  const d = newBlock('action', 'The color fades.');
  const e = newBlock('character', 'ÉLISE (O.S.)');
  const f = newBlock('character', 'ÉLISSE');
  const other = newBlock('scene', 'EXT. WATCHTOWER - DAY');
  document.blocks = [a, c, e, b, d, other, { ...e, id: 'cue2' }, f];
  const issues = languageIssues(document);
  assert.deepEqual(issues.map(issue => [issue.category, issue.blockId, issue.compareBlockId]), [
    ['Consistency', b.id, a.id], ['Terminology', d.id, c.id]
  ]);
  assert.equal(formatIssues(document).find(issue => issue.blockId === f.id && issue.compareBlockId)?.compareBlockId, e.id);
});

test('script tools limit comparisons, quotes and derived reports to the selected reveal', () => {
  const project = createProject('Harbour', 'film');
  const document = project.documents[0];
  const first = newBlock('scene', 'INT. CORRIDOR - DAY');
  const action = newBlock('action', 'She wears the same colour.');
  const later = newBlock('action', 'She wears a different color. They is here.');
  document.blocks = [first, action, newBlock('scene', 'EXT. SKY - DAY'), later];
  assert.equal(scriptForTools(project, document, ''), document);
  assert.equal(languageIssues(document).length, 2);
  const scoped = scriptForTools(project, document, first.sceneId);
  assert.deepEqual(scoped.blocks, [first, action]);
  assert.deepEqual(languageIssues(scoped), []);
  assert.deepEqual(scriptForTools(project, document, '', { sceneId: first.sceneId }).blocks, [first, action]);
  assert.deepEqual(scriptForTools(project, document, first.sceneId, { sceneId: document.blocks[2].sceneId }).blocks, []);
  assert.equal(scriptForTools(project, document, 'missing').blocks.length, 0);
  assert.equal(document.blocks.length, 4);
});

test('episode review respects the intersection of season, episode and audience reveal', () => {
  const project = createProject('Harbour', 'series', '', { seasons: 2, episodesPerSeason: 2 });
  const [early, next, late] = project.documents;
  early.blocks.push(newBlock('note', 'Private backstory'));
  late.blocks.push(newBlock('action', 'A late reveal.'));
  assert.deepEqual(scriptForTools(project, early, early.episodeId).blocks, early.blocks.slice(0, -1));
  assert.deepEqual(scriptForTools(project, late, early.episodeId).blocks, []);
  assert.deepEqual(scriptForTools(project, late, late.episodeId, { season: 1 }).blocks, []);
  assert.deepEqual(scriptForTools(project, next, late.episodeId, { episodeId: early.episodeId }).blocks, []);
  assert.deepEqual(scriptForTools(project, late, late.episodeId, { season: 2, episodeId: late.episodeId }).blocks, late.blocks);
});
