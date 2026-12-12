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
  const points: StoryPoint[] = doc.blocks.flatMap((block, index) => {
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
