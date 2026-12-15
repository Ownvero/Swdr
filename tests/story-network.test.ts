import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { newBlock, newDocument, sourceFor } from '../src/model';
import { channels, collides, graphBounds, labelPositions, nextNode, placeCast } from '../src/story/relationship-layout';
import { analyseStory, workerRequest, type StoryAnalysis } from '../src/story/background-analysis';
import { startStoryAnalysis } from '../src/story/start-analysis';
import { storyStructure } from '../src/story/story-profile';
import { allPairConnections, characterConnections, connectionsFor } from '../src/story/series-analysis';
import { queryStory } from '../src/story/series-model';
import type { StoryState } from '../src/story/series-model';
import { createProject } from '../src/workspace/project';

function fixture() {
  const project = createProject('Orchard', 'series');
  project.episodes = [1, 2].map(season => ({ id: 'ep' + season, number: 1, season, title: 'Orchard', synopsis: '' }));
  project.documents = project.episodes.map(episode => newDocument('Script', 'screenplay', episode.id));
  const [intro, finale] = project.documents;
  const opening = newBlock('scene', 'INT. BARN - DAY');
  const closing = newBlock('scene', 'EXT. BARN - NIGHT');
  intro.blocks = [opening, newBlock('character', 'ELI'), newBlock('action', 'Tara waits.'), closing, newBlock('character', 'TARA')];
  finale.blocks = [newBlock('scene', 'INT. TRAIN - DAY'), newBlock('character', 'ELI'), newBlock('character', 'TARA')];
  const source = sourceFor(project, intro, { sceneId: opening.sceneId, blockId: intro.blocks[2].id });
  const data: StoryState = {
    characters: ['Eli', 'Tara'].map(name => ({ id: name, name, aliases: [], source, role: '', motivation: '', conflict: '' })),
    points: [], exceptions: []
  };
  return { project, data, intro, finale };
}

test('a later season cannot add shared scenes or expose a future dialogue source for two known characters', () => {
  const { project, data, intro, finale } = fixture();
  const full = queryStory(project, data, {});
  const [pair] = allPairConnections(project, full);
  assert.equal(pair.sharedScenes, 1);
  assert.equal(pair.mutual, undefined);
  assert.equal(pair.firstSharedSource?.blockId, finale.blocks[2].id);
  for (const scope of [{ asOfId: intro.episodeId }, { season: 1 }, { episodeId: intro.episodeId }, { sceneId: intro.blocks[0].sceneId }]) {
    const visible = queryStory(project, data, scope);
    assert.equal(visible.characters.length, 2);
    assert.deepEqual(allPairConnections(project, visible), []);
    assert.deepEqual(characterConnections(project, visible, 'Eli'), []);
  }
  assert.equal(characterConnections(project, full, 'Eli')[0].firstSharedSource?.documentId, finale.id);
});

test('a scene inside a long film sequence cannot borrow a shared scene from later in that same sequence', () => {
  const { project, data, intro } = fixture();
  project.kind = 'film';
  project.episodes = [];
  project.documents = [intro];
  intro.episodeId = undefined;
  intro.blocks.push(newBlock('character', 'ELI'), ...Array.from({ length: 90 }, () => newBlock('scene', 'EXT. FIELD - DAY')));
  const visible = queryStory(project, data, { documentId: intro.id, asOfId: intro.blocks[0].sceneId });
  assert.equal(visible.characters.length, 2);
  assert.equal(allPairConnections(project, data, intro.id).length, 1);
  assert.equal(allPairConnections(project, visible, intro.id).length, 0);
});

test('ambiguous first names are not evidence that either character shares a scene', () => {
  const { project, data, finale } = fixture();
  const eli = data.characters[0];
  data.characters = [{...eli, name: 'Eli Hall'}, {...eli, name: 'Eli Cole', id: 'Cole'}, data.characters[1]];
  assert.deepEqual(allPairConnections(project, data), []);
  const changed = { ...project, documents: [project.documents[0], { ...finale, blocks: [finale.blocks[0], newBlock('character', 'ELI HALL'), finale.blocks[2]] }] };
  assert.equal(allPairConnections(changed, data)[0].pairKey, 'Eli/Tara');
});


test('the 100-character layout keeps all portrait captions separated and respects pinned positions', () => {
  const { data } = fixture();
  const people = Array.from({ length: 100 }, (_, n) => ({ ...data.characters[0], id: String(n), name: 'Guest ' + n }));
  const nodes = placeCast(people, new Map());
  const distances = nodes.flatMap(({ x, y }, i) => nodes.slice(i + 1).map(other => Math.hypot(other.x - x, other.y - y)));
  assert.equal(distances.length, 4950);
  assert.equal(Math.min(...distances), 176);
  assert.deepEqual(placeCast(people.slice(0, 7), new Map()), nodes.slice(0, 7));
  assert.equal(nextNode(nodes, nodes[0], 'ArrowRight')?.person.id, '6');
  const pin = { x: nodes[4].x + 8, y: nodes[4].y - 4 };
  const moved = placeCast(people, new Map([['7', pin]]));
  assert.deepEqual(moved[7], { person: people[7], ...pin });
  for (const layout of [nodes, moved, placeCast(people, new Map(), true)]) {
    assert.equal(layout.length, 100);
    for (const [i, first] of layout.entries()) {
      for (const second of layout.slice(i + 1)) assert(!collides(first, second));
    }
  }
});

test('opposite directed and mutual states remain individually selectable on the same pair', () => {
  const { project, data } = fixture();
  data.points = ['Trust', 'Pressure', 'Betrayal'].map((relationship, index) => ({
    id: 'r' + index, source: data.characters[0].source, kind: 'relationship', storyOrder: index,
    direction: index === 0 ? 'mutual' : 'directed', title: relationship, detail: '',
    participants: index === 2 ? ['Tara', 'Eli'] : ['Eli', 'Tara'], relationship: relationship as 'Trust' | 'Pressure' | 'Betrayal'
  }));
  const pairs = allPairConnections(project, data);
  const nodes = placeCast(data.characters, new Map());
  const lines = channels(nodes, pairs, '');
  assert.equal(lines.length, 3);
  assert.equal(lines[1].from.person.id, 'Eli');
  assert.equal(lines[2].from.person.id, 'Tara');
  assert.equal(channels(nodes, pairs, 'Pressure').length, 1);
  assert.equal(labelPositions(nodes, lines, graphBounds(nodes)).size, 3);
});

test('a worker request carries exact scope through structured clone and omits unrelated files, drafts and casting', () => {
  const { project, data, intro } = fixture();
  data.characters[0].notes = 'PRIVATE NOTE';
  project.assets.push({ id: 'photo', dataUrl: 'PRIVATE PHOTO', mime: 'image/png', addedAt: '', name: 'actor' });
  project.modules.production = { secret: 'PRIVATE PLAN' };
  const audience = queryStory(project, data, { asOfId: intro.episodeId });
  assert.equal(structuredClone(audience).scope, undefined);
  const request = { project, data: audience, units: storyStructure(project).units.slice(0, 1) };
  const message = structuredClone(workerRequest(request));
  assert.deepEqual(message.data.scope, audience.scope);
  assert.deepEqual(analyseStory(message), analyseStory(request));
  assert.equal(analyseStory(message).network.list.length, 0);
  const writer = workerRequest({ ...request, data: queryStory(project, data, {}) });
  assert.doesNotMatch(JSON.stringify(writer), /PRIVATE/);
  assert.equal(analyseStory(writer).network.list.length, 1);
});

test('worker results rejoin current portraits, cancellation drops stale messages, and load failures fall back once', () => {
  const { project, data } = fixture();
  data.characters[0].photoAssetId = 'local';
  const request = { project, data, units: storyStructure(project).units };
  const results: StoryAnalysis[] = [];
  const receive = (result: StoryAnalysis) => results.push(result);
  let terminated = 0;
  function channel() {
    return { postMessage() {}, terminate() { terminated++; } } as unknown as Worker;
  }
  const event = () => new MessageEvent('message', { data: structuredClone(analyseStory(workerRequest(request))) });
  const stale = channel();
  const cancel = startStoryAnalysis(request, receive, () => stale);
  cancel();
  stale.onmessage!(event());
  stale.onmessageerror!(event());
  assert.equal(results.length, 0);
  const current = channel();
  startStoryAnalysis(request, receive, () => current);
  current.onmessage!(event());
  current.onmessageerror!(event());
  assert.equal(results.length, 1);
  assert.equal(results[0].network.list[0].a, data.characters[0]);
  assert.equal(connectionsFor(results[0].network, 'Tara')[0].other, data.characters[0]);
  const denied = channel();
  startStoryAnalysis(request, receive, () => denied);
  denied.onmessageerror!(event());
  denied.onmessage!(event());
  assert.equal(terminated, 3);
  startStoryAnalysis(request, receive, () => { throw new Error('Workers unavailable'); });
  assert.deepEqual(results, [analyseStory(request), analyseStory(request), analyseStory(request)]);
});
