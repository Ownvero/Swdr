import { Schema } from 'prosemirror-model';
import type { Node as PMNode } from 'prosemirror-model';
import { BLOCK_KINDS, type BlockKind } from '../../model';

// One node type carries every screenplay element. The element is an attribute, so
// changing Action to Character is a markup change that keeps the block's identity,
// and copy/paste of a range keeps each paragraph's element (no per-type nodes to lose).
export const schema = new Schema({
  nodes: {
    doc: { content: '(element | dual | segment)+' },
    // Editor-only grouping keeps a long script's unaffected siblings out of
    // ProseMirror's decoration diff and the browser's paragraph layout.
    segment: {
      content: '(element | dual)+',
      toDOM: () => ['section', { class: 'swdr-segment' }, 0],
      parseDOM: [{ tag: 'section.swdr-segment' }]
    },
    element: {
      group: 'flow',
      content: 'text*',
      marks: 'bold italic underline',
      defining: true,
      attrs: {
        id: { default: '' },
        kind: { default: 'action' },
        sceneId: { default: null },
        sceneNumber: { default: null },
        alternate: { default: null },
        revision: { default: null }
      },
      parseDOM: [{
        tag: 'p[data-element]',
        getAttrs: dom => {
          const element = dom as HTMLElement;
          const kind = element.dataset.element as BlockKind;
          return { kind: BLOCK_KINDS.includes(kind) ? kind : 'action', id: '' };
        }
      }],
      toDOM: node => ['p', { 'data-element': node.attrs.kind, 'data-block-id': node.attrs.id, class: `swdr-el swdr-el-${node.attrs.kind}` }, 0]
    },
    // Dual dialogue is a real container: two speeches side by side. Editing either
    // column is ordinary text editing; the model flattens it back to flagged cues.
    dual: {
      content: 'column column',
      isolating: true,
      toDOM: () => ['div', { class: 'swdr-dual', 'data-dual': 'true' }, 0],
      parseDOM: [{ tag: 'div[data-dual]' }]
    },
    column: {
      content: 'element+',
      isolating: true,
      attrs: { side: { default: 'left' } },
      toDOM: node => ['div', { class: `swdr-dual-col swdr-dual-${node.attrs.side}` }, 0],
      parseDOM: [{ tag: 'div.swdr-dual-col', getAttrs: dom => ({ side: (dom as HTMLElement).classList.contains('swdr-dual-right') ? 'right' : 'left' }) }]
    },
    text: {}
  },
  marks: {
    bold: { toDOM: () => ['strong', 0], parseDOM: [{ tag: 'strong' }, { tag: 'b' }, { style: 'font-weight=bold' }, { style: 'font-weight=700' }] },
    italic: { toDOM: () => ['em', 0], parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style=italic' }] },
    underline: { toDOM: () => ['u', 0], parseDOM: [{ tag: 'u' }, { style: 'text-decoration=underline' }] }
  }
});

export function kindOf(node: PMNode): BlockKind {
  return node.attrs.kind as BlockKind;
}
