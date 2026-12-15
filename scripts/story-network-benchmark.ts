/** Run with node --import tsx scripts/story-network-benchmark.ts in an otherwise idle checkout. */
import { strict as assert } from 'node:assert';
import { arch, cpus, platform } from 'node:os';
import { newBlock, newDocument, sourceFor } from '../src/model';
import { allPairConnections, characterConnections } from '../src/story/series-analysis';
import { queryStory } from '../src/story/series-model';
import type { StoryState } from '../src/story/series-model';
import { createProject } from '../src/workspace/project';

const samples = [];
for (let i = 0; i < 8; i++) {
  const project = createProject('Ensemble', 'series');
  project.episodes = Array.from({ length: 24 }, (_, n) => ({
    id: 'e' + n, number: n % 12 + 1, season: 1 + Math.floor(n / 12), title: 'Episode ' + n, synopsis: ''
  }));
  const ids = Array.from({ length: 100 }, (_, n) => 'Speaker ' + n);
  project.documents = project.episodes.map((episode, index) => {
    const document = newDocument(episode.title, 'screenplay', episode.id);
    const cast = index === 0 ? ids : ids.slice(index, index + 12);
    document.blocks.push(...cast.flatMap(name => [newBlock('character', name.toUpperCase()), newBlock('dialogue', 'Present.')]));
    return document;
  });
  const intro = project.documents[0];
  const source = sourceFor(project, intro, { sceneId: intro.blocks[0].sceneId, blockId: intro.blocks[1].id });
  const data: StoryState = {
    characters: ids.map(name => ({ id: name, name, aliases: [], source, role: '', motivation: '', conflict: '' })),
    points: ids.flatMap((id, n) => [1, 2, 3].map(k => ({
      id: id + '/' + k, kind: 'relationship' as const, title: 'Alliance', detail: '', storyOrder: k, source,
      relationship: 'Alliance' as const, participants: [id, ids[(n + k) % ids.length]]
    }))),
    exceptions: []
  };
  const start = performance.now();
  const visible = queryStory(project, data, {});
  const degrees = visible.characters.map(person => characterConnections(project, visible, person.id).length);
  const pairs = allPairConnections(project, visible);
  const elapsed = performance.now() - start;
  assert.equal(pairs.length, 4950);
  assert.equal(pairs.filter(pair => pair.mutual).length, 300);
  assert(degrees.every(n => n === 99));
  if (i > 0) samples.push(Number(elapsed.toFixed(2)));
}
console.log(JSON.stringify({ node: process.version, cpu: cpus()[0].model, platform: platform(), arch: arch(),
  samplesMs: samples, medianMs: [...samples].sort((a, b) => a - b)[3] }));
