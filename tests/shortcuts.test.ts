import test from 'node:test';
import assert from 'node:assert/strict';
import { EditorState, TextSelection, type Command } from 'prosemirror-state';
import { history, undo, redo, undoDepth } from 'prosemirror-history';
import { newBlock, type BlockKind } from '../src/model';
import { createProject } from '../src/workspace/project';
import { exportArchive, importArchive } from '../src/interchange/archive';
import { exportDocx, decodeDocx } from '../src/interchange/office';
import { decodeFdx, decodeFountain, exportFdx, exportFountain } from '../src/interchange/screenplay';
import { conflict, defaults, keyChord, parseSettings, platformLabel, setWritingSettings } from '../src/writing/commands';
import { blocksToDoc, docToBlocks } from '../src/writing/pm/convert';
import { enterCommand, integrityPlugin, setKind, tabCommand } from '../src/writing/pm/plugins';
import { indexProject } from '../src/writing/pm/project-index';

const elements = ['general', 'scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition', 'shot', 'castList', 'act'] as const;

test('the ten digit positions resolve on Apple and PC layouts without stealing composing or AltGraph input', () => {
  const settings = parseSettings(null);
  for (const apple of [true, false]) {
    for (const [digit, kind] of elements.entries()) {
      const event = { metaKey: apple, ctrlKey: !apple, code: 'Digit' + digit, key: '&' };
      const chord = keyChord(event, apple)!;
      assert.equal(settings.byKey.get(chord), kind);
      assert.equal(platformLabel(chord, apple), (apple ? '⌘' : 'Ctrl+') + digit);
      for (const exception of [{ isComposing: true }, { keyCode: 229 }, { key: 'Dead' }, { defaultPrevented: true },
        { ctrlKey: true, metaKey: true }, { getModifierState: () => true }]) {
        assert.equal(keyChord({ ...event, ...exception }, apple), undefined);
      }
    }
  }
  assert.equal(settings.byKey.get('mod+alt+8'), 'note');
  assert.equal(settings.byKey.get('mod+shift+8'), 'note');
  assert.equal(settings.byKey.size, defaults.length + defaults.filter(b => b.alias).length);
});

test('preferences retain legacy Note and valid remaps, reject duplicates and leave selection keys alone', () => {
  const settings = parseSettings({ scene: 'Cmd+Option+1', note: 'Ctrl+Alt+8', dialogue: 'Ctrl+Shift+9', shot: 'mod+s', act: 'enter' });
  assert.equal(settings.bindings.note.key, 'mod+shift+8');
  assert.equal(settings.bindings.scene.key, 'mod+1');
  assert.equal(settings.byKey.get('mod+shift+9'), 'dialogue');
  assert.equal(settings.byKey.has('mod+5'), false);
  assert.equal(settings.byKey.get('mod+s'), 'save');
  assert.equal(settings.bindings.act.key, 'mod+9');
  assert.match(conflict(settings, 'action', 'mod+8')!, /Cast List/);
  for (const chord of ['mod+k', 'mod+x', 'mod+c', 'mod+v', 'mod+a', 'g', 'shift+tab']) assert.ok(conflict(settings, 'act', chord));
  assert.equal(parseSettings({ keys: { action: 'mod+8', castList: 'mod+2' } }).byKey.get('mod+8'), 'action');
  assert.equal(parseSettings({ keys: null, transitions: { action: { tab: 'evil' } } }).transitions.action, undefined);
});

function editor(kind: BlockKind, text: string, anchor = text.length, head = anchor) {
  const blocks = [newBlock(kind, text)];
  const doc = blocksToDoc(blocks);
  let state = EditorState.create({ doc, selection: TextSelection.create(doc, anchor + 1, head + 1), plugins: [history(), integrityPlugin] });
  return {
    apply(command: Command) { assert.equal(command(state, tr => { state = state.apply(tr); }), true); },
    blocks: () => docToBlocks(state.doc, blocks),
    get state() { return state; }
  };
}

test('changing kind preserves case, Unicode, reverse selection, identity and undo without re-detecting INT.', () => {
  const text = 'Int. Straße';
  const ed = editor('general', text, 9, 3);
  const id = ed.blocks()[0].id;
  for (const kind of [...elements, 'note'] as const) {
    ed.apply(setKind(kind));
    const block = ed.blocks()[0];
    assert.equal(block.text, text);
    assert.equal(block.id, id);
    assert.equal(block.kind, kind);
    assert.deepEqual([ed.state.selection.anchor, ed.state.selection.head], [10, 4]);
  }
  ed.apply(setKind('note'));
  assert.equal(undoDepth(ed.state), 10);
  ed.apply(undo);
  assert.equal(ed.blocks()[0].kind, 'act');
  ed.apply(redo);
  assert.equal(ed.blocks()[0].kind, 'note');
  const caret = editor('scene', text);
  caret.apply(setKind('action'));
  assert.equal(caret.blocks()[0].kind, 'action');
});

test('Enter and Tab leave completed cues and parentheticals as Dialogue and honour chosen transitions', () => {
  for (const command of [enterCommand, tabCommand(false)]) {
    for (const kind of ['character', 'parenthetical'] as const) {
      const ed = kind === 'parenthetical' ? editor(kind, '(low)', 4) : editor(kind, 'Mara');
      ed.apply(command);
      assert.deepEqual(ed.blocks().map(b => [b.kind, b.text]), [[kind, kind === 'parenthetical' ? '(low)' : 'Mara'], ['dialogue', '']]);
    }
  }
  const blank = editor('character', '');
  blank.apply(tabCommand(false));
  assert.equal(blank.blocks()[0].kind, 'transition');
  setWritingSettings({}, { character: { enter: 'parenthetical' }, general: { tab: 'shot' } });
  try {
    const ed = editor('character', 'AL');
    ed.apply(enterCommand);
    assert.equal(ed.blocks()[1].kind, 'parenthetical');
    const second = editor('general', 'Road.');
    second.apply(tabCommand(false));
    assert.equal(second.blocks()[1].kind, 'shot');
  } finally { setWritingSettings({}, {}); }
});

test('General, Cast List, custom FDX labels and legacy notes survive supported round trips', () => {
  const project = createProject('Backstage', 'stage');
  const doc = project.documents[0];
  doc.blocks = [newBlock('general', 'An empty room.'), newBlock('castList', 'Lark and Hope'), newBlock('act', 'ACT VII')];
  const expected = doc.blocks.map(({ kind, text }) => [kind, text]);
  const word = decodeDocx(exportDocx(doc), 'Backstage', false);
  assert.ok('document' in word);
  for (const result of [word, decodeFdx(exportFdx(doc), 'Backstage'), decodeFountain(exportFountain(doc), 'Backstage')]) {
    assert.deepEqual(result.document.blocks.map(({ kind, text }) => [kind, text]), expected);
  }
  const custom = decodeFdx('<FinalDraft><Content><Paragraph Type="Music &amp; lyrics"><Text>Verse</Text></Paragraph></Content></FinalDraft>', 'Song');
  doc.blocks.push(newBlock('note', 'Draft only'), custom.document.blocks[0]);
  const restored = importArchive(exportArchive(project)).documents[0];
  assert.deepEqual(restored.blocks, doc.blocks);
  assert.match(exportFdx(restored), /Type="Music &amp; lyrics"/);
  assert.equal(decodeFdx(exportFdx(restored), 'Song').document.blocks.at(-1)?.customType, 'Music & lyrics');
  assert.equal(decodeFountain(exportFountain(doc), 'Backstage').document.blocks[3].kind, 'note');
});

test('cross-episode suggestions stop at the selected reveal, including locations and vocal extensions', () => {
  const project = createProject('Signal', 'series', '', { seasons: 2, episodesPerSeason: 2 });
  project.documents.forEach((doc, i) => {
    doc.blocks = [newBlock('scene', 'EXT. PIER ' + i + ' - DAY'), newBlock('character', 'PILOT ' + i + ' (RADIO ' + i + ')')];
  });
  const index = indexProject(project, project.documents[3], undefined, project.episodes[1].id);
  assert.deepEqual(index.characters, ['PILOT 0', 'PILOT 1']);
  assert.deepEqual(index.locations, ['PIER 0', 'PIER 1']);
  assert.ok(index.extensions.includes('RADIO 1'));
  assert.ok(!index.extensions.includes('RADIO 2'));
  assert.equal(indexProject(project, project.documents[3], undefined, 'missing').characters.length, 0);
});
