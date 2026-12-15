import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { exportArchive, importArchive } from '../src/interchange/archive';
import { newBlock, newId } from '../src/model';
import { removeAssets } from '../src/production/photos';
import { castingLabel, selectedPortrait } from '../src/story/casting';
import type { Portrait } from '../src/story/casting';
import { characterDialogue } from '../src/story/dialogue';
import { findCastMatch, resolveCharacterPhoto } from '../src/story/series-analysis';
import { approveCanon, getStory, queryStory, saveCharacter } from '../src/story/series-model';
import type { Character } from '../src/story/series-model';
import { exactSource, sourceText } from '../src/story/source';
import { createProject } from '../src/workspace/project';
import { onePixelPng } from './support/fixtures';

function castFixture() {
  const project = createProject('A winter station', 'series', '', { seasons: 2 });
  const [intro, later] = project.documents;
  intro.blocks = [newBlock('scene', 'INT. SIGNAL BOX - DAWN'),
    newBlock('character', 'SAM (V.O.)'), newBlock('parenthetical', '(quietly)'), newBlock('dialogue', 'Wait for me.'),
    newBlock('character', 'IRA'), newBlock('dialogue', 'Have you decided?'), newBlock('character', 'SAM'),
    newBlock('dialogue', 'Wait for me.')];
  later.blocks = [newBlock('scene', 'EXT. CROSSING - MIDNIGHT'), newBlock('character', 'SAM'), newBlock('dialogue', 'Our secret meeting.')];
  const source = exactSource(project, intro, intro.blocks[1].id);
  const actor = { id: newId(), name: 'Invented player', personId: newId() };
  const assets = ['headshot', 'ref', 'photo'].map(name => ({ id: newId(), name, addedAt: project.createdAt,
    mime: 'image/png', dataUrl: 'data:image/png;base64,' + onePixelPng }));
  project.assets = assets;
  const portrait = (index: number, kind: Portrait['kind']): Portrait => ({
    assetId: assets[index].id, kind, performerId: kind === 'Headshot' ? actor.id : undefined,
    rights: 'Own work', sourceUrl: 'https://example.org/secret', credit: 'Private photographer', selectedAt: project.createdAt,
    crop: { zoom: 1.6, x: 34, y: 70 }
  });
  const person: Character = {
    id: newId(), name: 'Sam Reid', aliases: ['Sam', 'Hidden name'], source, role: 'Agent', motivation: 'Find shelter', conflict: '',
    biography: { Secret: 'Hidden fact' }, casting: {
      performers: [actor],
      assignments: [{ id: newId(), performerId: actor.id, status: 'Dream', part: 'Younger self' }],
      portraits: [portrait(0, 'Headshot'), portrait(1, 'Reference'), portrait(2, 'Character')]
    }
  };
  return { project, person, intro, later, actor };
}

test('portrait order respects explicit approval, local images, casting status and canon snapshots', () => {
  const { project, person, actor } = castFixture();
  const casting = person.casting!;
  const none = { ...person, casting: undefined, portraitUrl: 'https://example.org/external.jpg' };
  project.modules.production = { version: 1, documents: { original: { people: [
    { id: actor.personId, name: person.name, type: 'Cast', role: actor.name, photoAssetId: project.assets[0].id }
  ] } } };
  assert.equal(findCastMatch(project, none), undefined);
  assert.equal(resolveCharacterPhoto(project, none), undefined);
  assert.equal(findCastMatch(project, person)?.status, 'Dream');
  assert.match(castingLabel(person), /Dream casting/);
  assert.equal(selectedPortrait(project, person)?.portrait?.kind, 'Character');
  const canon = approveCanon(saveCharacter(project, person));
  const restored = importArchive(exportArchive(canon));
  assert.deepEqual(getStory(restored).draft.characters[0], JSON.parse(JSON.stringify(person)));
  casting.portraits.pop();
  assert.equal(selectedPortrait(project, person)?.portrait?.kind, 'Headshot');
  casting.assignments[0].status = 'Former';
  assert.equal(selectedPortrait(project, person)?.portrait?.kind, 'Reference');
  assert.equal(castingLabel(person), 'Uncast');
  const updated = saveCharacter(restored, person);
  const historical = getStory(updated).canon[0].data.characters[0];
  assert.equal(selectedPortrait(updated, historical)?.portrait?.kind, 'Character');
  assert.equal(removeAssets(updated, updated.assets.map(asset => asset.id)).assets.length, 3);
  const invalid = structuredClone(updated);
  getStory(invalid).draft.characters[0].casting!.portraits[0].crop.x = -1;
  assert.throws(() => importArchive(exportArchive(invalid)), /portrait/);
});

test('reveal projections withhold casting, undated notes and later lines while retaining verifiable first and last cues', () => {
  const { project, person, intro, later } = castFixture();
  const data = { characters: [person], points: [], exceptions: [] };
  const visible = queryStory(project, data, { asOfId: intro.episodeId });
  assert.doesNotMatch(JSON.stringify(visible), /Invented player|Private photographer|Hidden|secret|Agent|shelter/);
  assert.equal(selectedPortrait(project, visible.characters[0]), undefined);
  const voice = characterDialogue(project, visible, visible.characters[0]);
  assert.equal(voice.cues[0].blockId, intro.blocks[1].id);
  assert.equal(voice.cues.at(-1)?.blockId, intro.blocks[6].id);
  assert.equal(voice.total, 9);
  assert.equal(voice.share, 66.7);
  assert.equal(voice.recurring[0][0], 'wait for me');
  assert.deepEqual(voice.recurring[0][1].map(item => sourceText(project, item.source)), ['Wait for me.', 'Wait for me.']);
  assert.doesNotMatch(JSON.stringify(voice), /secret meeting/);
  const all = characterDialogue(project, data, person);
  assert.equal(all.scenes.at(-1)?.documentId, later.id);
  const duplicate = { ...person, id: newId(), name: 'Another Sam' };
  const collision = characterDialogue(project, { ...data, characters: [person, duplicate] }, person);
  assert.equal(collision.duplicates[0].id, duplicate.id);
  assert.equal(collision.passages.length, 0);
  assert.equal(characterDialogue(project, { ...data, characters: [person, { ...duplicate, aliases: [] }] }, person).words, 9);
});

test('pre-casting archives, later edits and historical portraits keep separate notes and assets', () => {
  const { project, person } = castFixture();
  const legacy = { ...person, notes: 'Original note', photoAssetId: project.assets[1].id,
    assetIds: [project.assets[2].id], casting: undefined, biography: undefined };
  const oldProject = approveCanon(saveCharacter(project, legacy));
  const imported = importArchive(exportArchive(oldProject));
  const original = getStory(imported).draft.characters[0];
  assert.deepEqual(original, JSON.parse(JSON.stringify(legacy)));
  const recast = approveCanon(saveCharacter(imported, { ...original, casting: person.casting, notes: 'Recast notes' }));
  const edited = saveCharacter(recast, { ...getStory(recast).draft.characters[0], notes: 'New draft', photoAssetId: undefined,
    casting: { ...person.casting!, portraits: [] } });
  const retained = removeAssets(edited, edited.assets.map(asset => asset.id));
  const restored = importArchive(exportArchive(retained));
  const { draft, canon } = getStory(restored);
  assert.deepEqual([canon[0].data, canon[1].data, draft].map(item => item.characters[0].notes),
    ['Original note', 'Recast notes', 'New draft']);
  assert.equal(resolveCharacterPhoto(restored, canon[0].data.characters[0]), project.assets[1].dataUrl);
  assert.equal(selectedPortrait(restored, canon[1].data.characters[0])?.portrait?.assetId, project.assets[2].id);
  assert.equal(resolveCharacterPhoto(restored, draft.characters[0]), undefined);
  assert.deepEqual(draft.characters[0].assetIds, [project.assets[2].id]);
  assert.equal(restored.assets.length, 3);
});

test('a shortlisted headshot can be preferred, restored and retained in canon after recasting', () => {
  const { project, person, intro } = castFixture();
  person.casting!.assignments[0].status = 'Shortlisted';
  person.casting!.portraits[0].preferred = true;
  const restored = importArchive(exportArchive(approveCanon(saveCharacter(project, person))));
  const { draft, canon } = getStory(restored);
  const current = draft.characters[0];
  const historical = canon[0].data.characters[0];
  assert.match(castingLabel(current), /Shortlisted/);
  assert.equal(selectedPortrait(restored, current)?.portrait?.kind, 'Headshot');
  assert.deepEqual(selectedPortrait(restored, current)?.portrait?.crop, { zoom: 1.6, x: 34, y: 70 });
  assert.equal(selectedPortrait(restored, queryStory(restored, draft, { asOfId: intro.episodeId }).characters[0]), undefined);
  current.casting!.assignments[0].status = 'Former';
  assert.equal(selectedPortrait(restored, current)?.portrait?.kind, 'Character');
  assert.equal(selectedPortrait(restored, historical)?.portrait?.kind, 'Headshot');
  current.casting!.portraits[1].preferred = true;
  assert.throws(() => saveCharacter(restored, current), /Invalid casting/);
  current.casting!.portraits[0].preferred = false;
  assert.equal(selectedPortrait(restored, current)?.portrait?.kind, 'Reference');
});
