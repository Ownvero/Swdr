import { sceneList } from '../model';
import type { Beat, DocumentModel, Project } from '../model';
import { snapshotDocument } from '../workspace/project';

export type Act = NonNullable<Beat['act']>;
export type BoardBeat = Beat & { act: Act };

/** Freeze inferred act assignments before inserting, moving or deleting cards on an older board. */
export function boardBeats(beats: Beat[]): BoardBeat[] {
  return beats.map((beat, index): BoardBeat => ({
    ...beat, act: beat.act ?? (index < Math.ceil(beats.length / 3) ? 1 : index < Math.ceil(beats.length * 2 / 3) ? 2 : 3)
  })).sort((a, b) => a.act - b.act);
}

export function moveCard(beats: Beat[], id: string, act: Act, before?: string): Beat[] {
  const moving = beats.find(item => item.id === id);
  if (!moving || id === before) return beats;
  const rows = boardBeats(beats).filter(item => item.id !== id);
  const at = before ? rows.findIndex(item => item.id === before && item.act === act) : rows.findIndex(item => item.act > act);
  if (before && at === -1) return beats;
  rows.splice(at === -1 ? rows.length : at, 0, { ...moving, act });
  return rows;
}

/** A setup must not depend on its own payoff, even indirectly. Existing broken references stay reviewable. */
export function setupChoices(beats: Beat[], id: string): Beat[] {
  const children = new Map<string, string[]>();
  for (const item of beats) {
    if (!item.setupBeatId) continue;
    const rows = children.get(item.setupBeatId) ?? [];
    rows.push(item.id);
    children.set(item.setupBeatId, rows);
  }
  const excluded = new Set([id]);
  for (const key of excluded) for (const child of children.get(key) ?? []) excluded.add(child);
  return beats.filter(item => !excluded.has(item.id));
}

export function storylineColor(name: string) {
  const palette = ['accent', 'success', 'warning', 'icon-purple', 'icon-pink', 'icon-teal', 'icon-orange', 'icon-blue'];
  let key = 0;
  for (const c of name.trim().toLowerCase()) key = (key * 31 + c.charCodeAt(0)) >>> 0;
  return 'var(--color-' + palette[key % palette.length] + ', var(--color-accent))';
}

/** Only linked scenes trade places. Unlinked scenes and any preamble keep their slots. */
export function scenePlan(document: DocumentModel) {
  if (document.kind !== 'screenplay') return undefined;
  const scenes = sceneList(document);
  const links = boardBeats(document.beats).flatMap(beat => beat.sceneId ? [beat.sceneId] : []);
  const targets = new Set(links);
  if (links.length < 2) return undefined;
  const byId = new Map(scenes.map(scene => [scene.id, scene]));
  if (byId.size !== scenes.length || targets.size !== links.length || links.some(id => !byId.has(id))) return {
    reason: 'Review missing or repeated scene links before matching the script to this board.', changes: [], order: []
  };
  let next = 0;
  const order = scenes.map(scene => targets.has(scene.id) ? byId.get(links[next++])! : scene);
  const changes = order.flatMap((scene, index) => scene.id === scenes[index].id ? [] : [{ index, scene }]);
  if (!changes.length) return undefined;
  const reason = document.lockedPages?.length ? 'Page locks are active. Review the proposed order without moving locked pages.'
    : document.blocks.some(item => item.kind === 'act') ? 'The script has act headings. Move scenes in the script to preserve those boundaries.'
    : undefined;
  return { order, changes, reason };
}

export function applyScenePlan(project: Project, reviewed: DocumentModel): Project {
  const current = project.documents.find(item => item.id === reviewed.id);
  if (current !== reviewed) throw new Error('The draft changed. Review the scene order again.');
  const plan = scenePlan(current);
  if (!plan || plan.reason) return project;
  const scenes = sceneList(current);
  const sections = new Map(scenes.map((scene, index) =>
    [scene.id, current.blocks.slice(scene.index, scenes[index + 1]?.index)]));
  const blocks = [...current.blocks.slice(0, scenes[0].index), ...plan.order.flatMap(scene => sections.get(scene.id)!)];
  const saved = snapshotDocument(project, current.id, 'Before scene reorder', 'stash');
  return { ...saved, documents: saved.documents.map(doc => doc.id === current.id ? { ...doc, blocks } : doc) };
}
