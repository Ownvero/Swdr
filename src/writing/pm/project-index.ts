import { sourceFor, type Block, type DocumentModel, type Project } from '../../model';
import { storyEvidenceInScope, type StoryScope } from '../../story/series-model';
import { indexScript, type ScriptIndex } from './smarttype';

// Block lists are immutable. Index each neighbouring draft once and release with that draft.
const neighbours = new WeakMap<Block[], ScriptIndex>();

export function indexProject(project: Project, current: DocumentModel, excludeId?: string, storyAsOf?: string, scope?: StoryScope): ScriptIndex {
  const cutoff = storyAsOf ?? current.episodeId;
  const visible = (scope || cutoff) && storyEvidenceInScope(project, { ...scope, documentId: current.id, asOfId: cutoff });
  const script = (doc: DocumentModel) => {
    if (!visible) return doc.blocks;
    if (doc.episodeId && visible(sourceFor(project, doc))) return doc.blocks;
    let sceneId: string | undefined;
    return doc.blocks.filter(block => {
      if (block.kind === 'scene') sceneId = block.sceneId ?? block.id;
      return visible(sourceFor(project, doc, { sceneId, blockId: block.id }));
    });
  };
  const primary = indexScript(script(current), excludeId);
  const others: ScriptIndex[] = [];
  for (const doc of project.documents) {
    if (doc.id === current.id || doc.kind === 'av') continue;
    if (visible && !visible(sourceFor(project, doc))) {
      if (scope?.sceneId) others.push(indexScript(script(doc)));
      continue;
    }
    let index = neighbours.get(doc.blocks);
    if (!index) {
      index = indexScript(doc.blocks);
      neighbours.set(doc.blocks, index);
    }
    others.push(index);
  }
  if (!others.length) return primary;
  const combine = (key: keyof ScriptIndex) => [...new Set([primary, ...others].flatMap(index => index[key]))];
  return { locations: combine('locations'), times: combine('times'), characters: combine('characters'),
    transitions: combine('transitions'), extensions: combine('extensions') };
}
