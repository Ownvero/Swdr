import assert from 'node:assert/strict';
import { test } from 'node:test';
import { history, undo, undoDepth } from 'prosemirror-history';
import { EditorState, TextSelection } from 'prosemirror-state';
import { newBlock } from '../src/model';
import { blocksToDoc } from '../src/writing/pm/convert';
import { remoteTextUpdate } from '../src/writing/pm/remote';

test('a team acknowledgement keeps undo and a remote prefix moves the caret past the same words', () => {
  const line = newBlock('dialogue', 'Tell me which boat.');
  const doc = blocksToDoc([line]);
  let state = EditorState.create({ doc, plugins: [history()], selection: TextSelection.create(doc, line.text.length + 1) });
  const local = ' The clock ticks.';
  const remote = 'Late at night, ';
  state = state.apply(state.tr.insertText(local));
  const ack = remoteTextUpdate(state, blocksToDoc([{ ...line, text: line.text + local }]));
  assert.ok(ack && !ack.docChanged);
  const incoming = remoteTextUpdate(state, blocksToDoc([{ ...line, text: remote + line.text + local }]));
  assert.ok(incoming);
  state = state.apply(incoming);
  assert.equal(state.selection.anchor, 1 + remote.length + line.text.length + local.length);
  assert.equal(undoDepth(state), 1);
  assert.ok(undo(state, change => { state = state.apply(change); }));
  assert.equal(state.doc.textContent, remote + line.text);
});

test('single-line updates handle repeated words and leave structural revisions to full reload', () => {
  const line = newBlock('action', 'Rain. Rain.');
  const state = EditorState.create({ doc: blocksToDoc([line]) });
  for (const text of ['Rain.', 'Rain. Rain. Rain.', '', 'Fog.']) {
    const update = remoteTextUpdate(state, blocksToDoc([{ ...line, text }]));
    assert.ok(update);
    assert.equal(update.doc.textContent, text);
  }
  assert.equal(remoteTextUpdate(state, blocksToDoc([newBlock('action', line.text)])), null);
  assert.equal(remoteTextUpdate(state, blocksToDoc([line, newBlock('action', 'Waves.')])), null);
});
