import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EditorState, TextSelection } from 'prosemirror-state';
import { newBlock } from '../src/model';
import { blocksToDoc } from '../src/writing/pm/convert';
import { presentationKey, presentationPlugin } from '../src/writing/pm/plugins';

const options = { placeholderFor: () => '', sceneNumbers: () => true };
const presentation = (state: EditorState) => presentationKey.getState(state)!;
const fresh = (state: EditorState) => EditorState.create({doc:state.doc, plugins:[presentationPlugin(options)]});

test('editing headings and dialogue maps the same scene numbers, revisions and alternates as a full layout', () => {
  const doc = blocksToDoc([
    newBlock('scene', 'EXT. DAM - NIGHT'),
    { ...newBlock('action', 'Rising water.'), revision: 'Blue' },
    { ...newBlock('dialogue', 'Run!'), alternate: ['Go!'] },
    newBlock('scene', 'INT. MILL - DAY')
  ]);
  let state = EditorState.create({doc, plugins:[presentationPlugin(options)]});
  for (const index of [0, 1, 2, 3]) {
    let offset = 1;
    for (let i = 0; i < index; i++) offset += state.doc.child(i).nodeSize;
    state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, offset)));
    state = state.apply(state.tr.delete(offset, offset + state.doc.child(index).content.size));
    assert.deepEqual(presentation(state), presentation(fresh(state)));
    state = state.apply(state.tr.insertText('Mist'));
    assert.deepEqual(presentation(state), presentation(fresh(state)));
  }
  state = state.apply(state.tr.split(state.selection.from));
  assert.deepEqual(presentation(state), presentation(fresh(state)));
});
