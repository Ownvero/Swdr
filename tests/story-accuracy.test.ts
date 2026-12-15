import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newBlock } from '../src/model';
import { createProject } from '../src/workspace/project';
import { scanProjectScripts, scriptDiscoveryPreview, flashbacks } from '../src/story/series-analysis';
import { queryStory, sortStory, type StoryPoint } from '../src/story/series-model';
import { exactSource, validSource } from '../src/story/source';

test('night shift fixture separates four speakers, three shared pairs and a late discovery across all cutoffs', () => {
  const project = createProject('Night shift', 'film');
  const doc = project.documents[0];
  // This fixture is independent of the seeded projects. The cut from scene 2 to 3 goes back in time.
  const cast = [['TARA', 'SIV'], ['TARA', 'VIN'], ['SIV', 'VIN'], ['TARA', 'SIV'], ['ORA']];
  const headings = ['HALL', 'STAIRS', 'FLAT', 'ROOF', 'TRAIN'];
  doc.blocks = cast.flatMap((names, i) => [newBlock('scene', 'INT. ' + headings[i] + ' - NIGHT'),
    ...names.flatMap(name => [newBlock('character', name), newBlock('dialogue', 'One more turn.')])]);
  const draft = {characters:[], points:[], exceptions:[]};
  const scan = scanProjectScripts(project, draft, doc.id);
  assert.deepEqual(scan.newCharacters.map(c => c.cueName).sort(), ['ORA','SIV','TARA','VIN']);
  assert.deepEqual(scan.suggestedLinks.map(link => [link.aName.toUpperCase(), link.bName.toUpperCase()].sort().join('/') + '=' + link.sharedScenes).sort(),
    ['SIV/TARA=2','SIV/VIN=1','TARA/VIN=1']);
  assert.ok([...scan.newCharacters, ...scan.suggestedLinks].every(item => validSource(project,item.source,true)));
  assert.equal(scan.suggestedLinks.some(item => 'relationship' in item), false);
  const points: StoryPoint[] = doc.blocks.flatMap(block => {
    if (block.kind !== 'scene') return [];
    const i = headings.findIndex(heading => block.text.includes(heading));
    return [{id:'event-'+i, title:headings[i], source:exactSource(project, doc, block.id), participants:[],
      storyOrder:[2,3,1,4,5][i], detail:'', kind:'event'}];
  });
  assert.deepEqual(sortStory(project, points, 'story').map(point => point.title), ['FLAT','HALL','STAIRS','ROOF','TRAIN']);
  assert.deepEqual([...flashbacks(project, points)], ['event-2']);
  for (const [i, point] of points.entries()) {
    const asOfId = point.source.sceneId;
    const view = queryStory(project,{...draft,points},{asOfId});
    assert.deepEqual(view.points.map(item=>item.title), headings.slice(0,i+1));
    const preview = scriptDiscoveryPreview(project, doc.id, asOfId);
    assert.equal(preview.speakingRoles, [2,3,3,3,4][i]);
    assert.equal(preview.scenes, i+1);
    assert.equal(preview.sharedPairs, [1,2,3,3,3][i]);
  }
});

test('a fresh scan retains its reveal cutoff, withholds ambiguous cues and uses the second cue for a pair', () => {
  const project = createProject('Station', 'series', '', { episodesPerSeason: 2 });
  const [first, later] = project.documents;
  first.blocks = [newBlock('scene', 'EXT. STATION - NIGHT'),
    newBlock('character', 'SAM'), newBlock('character', 'JO'), newBlock('character', 'IRA')];
  later.blocks = [newBlock('scene', 'INT. TRAIN - DAY'), newBlock('character', 'HIDDEN')];
  const source = exactSource(project, first, first.blocks[0].id);
  const cast = ['Sam Hart', 'Sam Lee'].map(name => ({
    id: name, name, role: '', aliases: [], motivation: '', conflict: '', source
  }));
  const projection = queryStory(project, { characters: cast, points: [], exceptions: [] }, { asOfId: first.episodeId });
  const scan = scanProjectScripts(project, projection);
  assert.deepEqual(scan.ambiguousCues, ['SAM']);
  assert.deepEqual(scan.newAppearances, []);
  assert.deepEqual(scan.newCharacters.map(item => item.cueName), ['JO', 'IRA']);
  assert.equal(scan.suggestedLinks.length, 1);
  assert.equal(scan.suggestedLinks[0].source.blockId, first.blocks[3].id);
  assert.doesNotMatch(JSON.stringify(scan), /HIDDEN/);
});

test('records sourced to private notes do not cross the audience boundary', () => {
  const project = createProject('Private cut', 'film');
  const doc = project.documents[0];
  doc.blocks.push(newBlock('note', 'Writer memo'), newBlock('action', 'The train departs.'));
  const points: StoryPoint[] = doc.blocks.slice(1).map((block, index) => ({
    id: block.id, kind: 'event', title: block.text, detail: '', source: exactSource(project, doc, block.id),
    storyOrder: index, participants: []
  }));
  const data = { points, characters: [], exceptions: [] };
  assert.equal(queryStory(project, data, {}).points.length, 2);
  const audience = queryStory(project, data, { asOfId: doc.blocks[0].sceneId });
  assert.deepEqual(audience.points.map(point => point.title), ['The train departs.']);
});
