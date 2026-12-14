import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { EditorState, TextSelection } from 'prosemirror-state';
import { history, undo, redo } from 'prosemirror-history';
import { newBlock, newDocument, type Block } from '../src/model';
import { blocksToDoc, docToBlocks } from '../src/writing/pm/convert';
import { enterCommand, inlineEdit, integrityPlugin, joinSegments, pageDecorations, presentationKey, presentationPlugin } from '../src/writing/pm/plugins';
import { paginateDocument } from '../src/writing/layout';
import { remoteTextUpdate } from '../src/writing/pm/remote';

const lines = () => Array.from({ length: 150 }, (_, n) => newBlock('action', 'Line ' + n));
const presentation = presentationPlugin({ placeholderFor: () => '', sceneNumbers: () => true });

test('long scripts preserve text, dual dialogue, styling, page labels and scene numbers across view segments', () => {
  const script = newDocument('House Lights', 'screenplay');
  const blocks: Block[] = lines();
  blocks[2] = { ...newBlock('scene', 'EXT. STAGE - DAY'), sceneNumber: '3A' };
  blocks[31] = { ...newBlock('character', 'LUCY'), dual: 'left' };
  blocks[32] = { ...newBlock('dialogue', 'Is it time?'), alternate: ['Ready?'] };
  blocks[33] = { ...newBlock('character', 'KAI'), dual: 'right' };
  blocks[34] = { ...newBlock('dialogue', 'Almost.'), styles: [{ from: 0, to: 3, style: 'bold' }] };
  blocks[35] = { ...newBlock('action', 'Lights dim.'), revision: 'Pink' };
  script.blocks = blocks;
  const doc = blocksToDoc(blocks, true);
  doc.check();
  const again = docToBlocks(doc, blocks);
  assert.deepEqual(again, blocks);
  assert(again.every((block, index) => block === blocks[index]));
  const { pages } = paginateDocument(script);
  const widgets = pageDecorations(doc, pages).find().sort((a, b) => a.from - b.from).map(d => d.spec.key).filter(Boolean);
  assert.deepEqual(widgets, [...pages.slice(1).map(page => 'page-' + page.label + '--'), 'page-end']);
  assert.equal(presentationKey.getState(EditorState.create({ doc, plugins: [presentation] }))!.scenes, 1);
  script.paper = 'a4';
  script.kind = 'stageplay';
  script.blocks[44].text += ' several more words'.repeat(28);
  assert.deepEqual(paginateDocument(script), paginateDocument(structuredClone(script)));
});

test('Backspace and Delete join across an invisible segment in one undoable transaction', () => {
  const blocks = lines();
  const doc = blocksToDoc(blocks, true);
  const boundary = doc.firstChild!.nodeSize;
  for (const back of [true, false]) {
    const selection = TextSelection.create(doc, boundary + (back ? 2 : -2));
    let state = EditorState.create({ doc, selection, plugins: [history(), integrityPlugin] });
    const dispatch = (tr: typeof state.tr) => { state = state.apply(tr); };
    assert(joinSegments(back)(state, dispatch));
    const result = docToBlocks(state.doc, blocks);
    assert.equal(result.length, blocks.length - 1);
    assert.equal(result[31].text, 'Line 31Line 32');
    assert.equal(state.selection.$from.parentOffset, 'Line 31'.length);
    assert(undo(state, dispatch));
    assert(state.doc.eq(doc));
    assert(state.selection.eq(selection));
    assert(redo(state, dispatch));
    assert.deepEqual(docToBlocks(state.doc, blocks), result);
  }
});

test('a split inside a segment gets a new identity, and a remote inline edit retains the local selection', () => {
  const blocks = lines();
  const doc = blocksToDoc(blocks, true);
  const selection = TextSelection.create(doc, doc.firstChild!.nodeSize + 4);
  let state = EditorState.create({ doc, selection, plugins: [integrityPlugin, presentation] });
  assert(inlineEdit(state.tr.insertText('!')));
  const incoming = [...blocks];
  incoming[50] = { ...blocks[50], text: 'New text' };
  const remote = remoteTextUpdate(state, blocksToDoc(incoming, true));
  assert(remote);
  state = state.apply(remote);
  assert(state.selection.eq(selection));
  assert(enterCommand(state, tr => {
    assert(!inlineEdit(tr));
    state = state.apply(tr);
  }));
  const result = docToBlocks(state.doc, blocks);
  assert.equal(result.length, blocks.length + 1);
  assert.equal(new Set(result.map(item => item.id)).size, result.length);
  assert.equal(result[32].text + result[33].text, blocks[32].text);
  assert.equal(result[51].text, 'New text');
});
