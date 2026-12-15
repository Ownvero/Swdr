import { strict as assert } from 'node:assert';
import test from 'node:test';
import { newBlock } from '../src/model';
import { createProject } from '../src/workspace/project';
import { exactSource } from '../src/story/source';
import { continuityConflicts, getStory, queryStory, reviewException, saveStoryPoint, type StoryPoint } from '../src/story/series-model';
import { storyWarnings } from '../src/story/record-review';
import { exportArchive, importArchive } from '../src/interchange/archive';

function harbour() {
  const project = createProject('Mirror Lake', 'film');
  const doc = project.documents[0];
  doc.blocks = [newBlock('scene', 'EXT. LODGE - NIGHT'), newBlock('action', 'Mae carries the only key.'),
    newBlock('scene', 'INT. CAR - NIGHT'), newBlock('action', 'Sol turns the same key.')];
  const beat = (i: number): StoryPoint => ({ id: 'record-' + i, kind: 'event', title: doc.blocks[i].text, detail: '',
    storyOrder: 12, source: exactSource(project, doc, doc.blocks[i].id), participants: [], storyline: 'Missing key',
    factType: 'Possession', subject: 'Brass key', value: i === 1 ? 'Mae' : 'Sol' });
  return { project, first: beat(1), last: beat(3) };
}

test('two incompatible claims in one time slot require review, with no leak through exceptions or hidden evidence', () => {
  const { project, first, last } = harbour();
  const edited = saveStoryPoint(saveStoryPoint(project, first), last);
  const flags = continuityConflicts(getStory(edited).draft.points);
  assert.equal(flags.length, 1);
  assert.deepEqual(flags[0].records.map(item => item.source.blockId), [first.source.blockId, last.source.blockId]);
  const reviewed = reviewException(edited, flags[0].id, 'Sol is in a reflection');
  const restored = importArchive(exportArchive(reviewed));
  const data = getStory(restored).draft;
  assert.equal(data.exceptions[0].reason, 'Sol is in a reflection');
  const early = queryStory(restored, data, { asOfId: first.source.sceneId });
  assert.equal(early.exceptions.length, 0);
  assert.doesNotMatch(JSON.stringify(early), /Sol/);
  assert.equal(continuityConflicts([first, { ...last, value: 'MAE' }]).length, 0);
  assert.equal(continuityConflicts([first, { ...last, storyOrder: 13 }]).length, 0);
  assert.throws(() => saveStoryPoint(project, { ...first, value: '' }), /value/);
});

test('setup, payoff and calendar prompts use only authored evidence within the boundary', () => {
  const { first, last } = harbour();
  const setup: StoryPoint = { ...first, marker:'Setup', storyDate:'2025-10-23' };
  const payoff: StoryPoint = { ...last, storyOrder: 18, storyDate:'2025-10-21', marker:'Payoff', causeId: setup.id };
  assert.deepEqual(storyWarnings([setup]).map(warning => warning.kind), ['setup']);
  assert.deepEqual(storyWarnings([payoff]).map(warning => warning.kind), ['payoff']);
  assert.deepEqual(storyWarnings([payoff, setup]).map(warning => warning.kind), ['date']);
  assert.deepEqual(storyWarnings([setup, { ...payoff, timing:'Alternative chronology' }]), []);
  assert.deepEqual(storyWarnings([setup, { ...payoff, storyDate:'Late October' }]), []);
});

test('a known fact before its specified discovery is reviewable, a suspicion or later audience disclosure is not', () => {
  const {first, last} = harbour();
  const known: StoryPoint = { ...first, kind:'knowledge', participants:['Mae'], knowledge:'Confirmed',
    causeId:last.id, factKey:'owner', storyOrder:4, factType:undefined };
  const discovery = { ...last, storyOrder:5 };
  const review = continuityConflicts([known, discovery]);
  assert.equal(review.length, 1);
  assert.match(review[0].title, /knowledge/i);
  assert.equal(continuityConflicts([{...known, knowledge:'Suspects'}, discovery]).length, 0);
  assert.equal(continuityConflicts([{...known, storyOrder:6}, discovery]).length, 0);
  assert.equal(continuityConflicts([known, {...discovery, timing:'Uncertain'}]).length, 0);
  assert.equal(continuityConflicts([known, {...known, id:'other', knowledge:'Unaware'}]).length, 1);
});
