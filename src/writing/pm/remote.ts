import type { Node as PMNode } from 'prosemirror-model';
import type { EditorState, Transaction } from 'prosemirror-state';

/**
 * Keep the live selection and local undo stack on a server acknowledgement.
 * Restrict rebasing to a single element with unchanged identity and metadata.
 * Structural replacements use the editor's full document reload.
 */
export function remoteTextUpdate(state: EditorState, incoming: PMNode): Transaction | null {
  const previous = state.doc;
  const start = previous.content.findDiffStart(incoming.content);
  if (start === null) return state.tr;
  const end = previous.content.findDiffEnd(incoming.content);
  if (!end) return null;
  // Common prefixes and suffixes can overlap, e.g. a repeated word.
  const overlap = Math.max(0, start - Math.min(end.a, end.b));
  const oldEnd = end.a + overlap;
  const newEnd = end.b + overlap;
  const before = previous.resolve(start);
  const after = incoming.resolve(start);
  if (!before.parent.isTextblock || !before.parent.sameMarkup(after.parent)
    || !before.sameParent(previous.resolve(oldEnd)) || !after.sameParent(incoming.resolve(newEnd))) return null;
  const change = state.tr.replace(start, oldEnd, incoming.slice(start, newEnd));
  if (!change.doc.eq(incoming)) return null;
  return change.setMeta('swdr-external', true).setMeta('addToHistory', false);
}
