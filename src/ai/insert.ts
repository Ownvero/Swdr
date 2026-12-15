import { closeHistory } from 'prosemirror-history';
import { Selection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { Block } from '../model';
import { blocksToDoc } from '../writing/pm/convert';

// Go through the live editor. Reloading a replacement document would discard its undo stack.
const editors = new Map<string, EditorView>();

export function bindAiInsertion(editor: EditorView, documentId: string) {
  editors.set(documentId, editor);
  return () => { if (editors.get(documentId) === editor) editors.delete(documentId); };
}

export function insertReviewedBlocks(documentId: string, blocks: Block[], anchor?: Block): 'inserted' | 'stale' | 'no-editor' {
  const editor = editors.get(documentId);
  if (!editor) return 'no-editor';
  if (!editor.editable || editor.isDestroyed || !blocks.length) return 'stale';
  const { state } = editor;
  let at = anchor ? -1 : state.doc.content.size;
  // A passage in either column of dual dialogue anchors the insertion after the entire pair.
  if (anchor) state.doc.descendants((node, pos) => {
    if (node.attrs.id !== anchor.id || node.textContent !== anchor.text || node.attrs.kind !== anchor.kind) return;
    const start = state.doc.resolve(pos);
    // Normal blocks can be inside a segment. A column always has the
    // complete dual dialogue pair as its immediate parent.
    at = start.parent.type.name === 'column' ? start.after(start.depth - 1) : pos + node.nodeSize;
  });
  if (at < 0) return 'stale';
  const content = blocksToDoc(blocks).content;
  const edit = closeHistory(state.tr).insert(at, content);
  edit.setSelection(Selection.near(edit.doc.resolve(at + content.size), -1));
  editor.dispatch(edit.scrollIntoView());
  editor.dispatch(closeHistory(editor.state.tr));
  requestAnimationFrame(() => { if (!editor.isDestroyed) editor.focus(); });
  return 'inserted';
}
