/**
 * The project context the AI partner works from: the story bible, characters, outline, the scene the
 * writer is in, and a sample of their own pages for voice. Built on the device from the project.
 */
import { sceneList, sourceFor } from '../model';
import type { Block, DocumentModel, Project, SourceRef } from '../model';
import { getStory, knowledgeStates, queryStory, relationshipStates, sortStory, storyEvidenceInScope, type StoryScope } from '../story/series-model';
import { episodeCode, exactSource } from '../story/source';
import { isStoryProject, storyStructure } from '../story/story-profile';
import { scriptReport } from '../writing/script-insights';

const LIMIT = 50_000;

export function fountain(blocks: Block[]): string {
  return blocks.filter(block => block.kind !== 'note' && block.text.trim()).map(block => {
    const text = block.text.trim();
    if (block.kind === 'scene') return `\n${text.toUpperCase()}`;
    if (block.kind === 'character') return `\n${text.toUpperCase()}`;
    if (block.kind === 'transition') return `\n> ${text.toUpperCase()}`;
    if (block.kind === 'dialogue' || block.kind === 'parenthetical') return text;
    return `\n${text}`;
  }).join('\n').trim();
}

function sceneBounds(blocks: Block[], at: number): { start: number; end: number } {
  const boundary = (block: Block) => block.kind === 'scene' || block.kind === 'act';
  let start = at;
  while (start > 0 && !boundary(blocks[start])) start -= 1;
  let end = at + 1;
  while (end < blocks.length && !boundary(blocks[end])) end += 1;
  return { start, end };
}

export type Boundary = 'story' | 'pages' | 'scene' | 'selection' | 'none';
export interface Evidence { tag: string; source: SourceRef }
export interface Material { context: string; original: string; evidence: Evidence[] }
interface ContextOptions {
  storyScope?: StoryScope;
  boundary?: Boundary;
  approvedOnly?: boolean;
  blockId?: string;
  selection?: string;
  selectionAnchorId?: string;
  extra?: string;
  storyAsOf?: string;
}

export function aiContext(project: Project, document: DocumentModel | undefined, options: ContextOptions = {}): string {
  return reviewMaterial(project, document, options).context;
}

/** Keep original text and navigation IDs local. Only the rendered context is sent to the provider. */
export function reviewMaterial(project: Project, document: DocumentModel | undefined, options: ContextOptions = {}): Material {
  const boundary = options.boundary ?? 'story';
  const empty = (context = ''): Material => ({ context, original: '', evidence: [] });
  if (boundary === 'none') return empty();
  const parts: string[] = [`Project: ${project.title} (${project.kind})`];
  const storyProject = isStoryProject(project);
  const structure = storyProject ? storyStructure(project, document?.id) : undefined;
  const scope = { ...options.storyScope, asOfId: options.storyScope?.asOfId || options.storyAsOf,
    documentId: options.storyScope?.documentId ?? document?.id };
  const constrained = !!(scope.asOfId || scope.season || scope.episodeId || scope.sceneId);
  const explicitScope = structure && constrained ? storyEvidenceInScope(project, scope) : undefined;
  const episode = project.episodes.find(item => item.id === document?.episodeId);
  const cursor = document?.blocks.findIndex(block => block.id === options.blockId) ?? -1;
  const bounds = document && cursor >= 0 ? sceneBounds(document.blocks, cursor) : undefined;
  if (boundary === 'scene' && !bounds) return empty();
  const pagesWithoutCursor = boundary === 'pages' && !options.blockId;
  if ((options.blockId && cursor < 0) || (explicitScope && !pagesWithoutCursor &&
    (!document || !explicitScope(exactSource(project, document, options.blockId))))) {
    return empty(boundary === 'story' ? parts[0] : '');
  }

  const script = document?.kind !== 'av' ? document : undefined;
  const sources = new Map<string, SourceRef>();
  const evidence: Evidence[] = [];
  const cite = (source: SourceRef) => {
    if (!source.blockId) return '';
    const existing = evidence.find(item => item.source.blockId === source.blockId && item.source.revisionId === source.revisionId
      && item.source.documentId === source.documentId);
    if (existing) return existing.tag;
    const tag = `[S${evidence.length + 1}]`;
    evidence.push({ tag, source });
    return tag;
  };
  const scriptBlocks: Block[] = [];
  if (script && (bounds || !storyProject || episode || pagesWithoutCursor)) {
    let sceneId: string | undefined;
    // Validate selections against the same visible lines, including a drag across a scene break.
    const start = boundary === 'scene' && bounds ? bounds.start : 0;
    for (let i = start; i < (bounds?.end ?? script.blocks.length); i++) {
      const block = script.blocks[i];
      if (block.kind === 'scene') sceneId = block.sceneId ?? block.id;
      if (block.kind === 'note') continue;
      const source = sourceFor(project, script, { sceneId, blockId: block.id });
      if (explicitScope && !explicitScope(source)) continue;
      sources.set(block.id, source);
      scriptBlocks.push(block);
    }
  }
  if (boundary === 'pages') {
    const excerpts: string[] = [];
    let remaining = LIMIT - 64;
    for (const block of scriptBlocks) {
      if (!block.text.trim()) continue;
      const tag = `[S${evidence.length + 1}]`;
      const line = `${tag} ${block.kind} · ${block.text}`;
      if (line.length + 1 > remaining) {
        excerpts.push('Excerpt ends here. Later lines were omitted.');
        break;
      }
      evidence.push({ tag, source: sources.get(block.id)! });
      excerpts.push(line);
      remaining -= line.length + 1;
    }
    return { context: excerpts.join('\n'), original: fountain(scriptBlocks.slice(0, evidence.length)).slice(0, 8000), evidence };
  }
  const visibleScenes = script ? sceneList({ ...script, blocks: scriptBlocks }) : [];
  const sceneIds = new Set(visibleScenes.map(scene => scene.id));
  const blockIds = new Set(sources.keys());
  const anchor = options.selectionAnchorId ? (script?.blocks.findIndex(block => block.id === options.selectionAnchorId) ?? -1) : cursor;
  const range = script && anchor >= 0 && cursor >= 0 ? script.blocks.slice(Math.min(anchor, cursor), Math.max(anchor, cursor) + 1) : [];
  const selected = options.selection?.trim().slice(0, 6000) ?? '';
  const selection = selected && range.length && range.every(block => blockIds.has(block.id))
    && range.map(block => block.text).join(' ').replace(/\s+/g, ' ').includes(selected.replace(/\s+/g, ' ')) ? selected : '';
  if (boundary === 'selection') {
    if (!selection) return empty();
    return { context: `${cite(sources.get(range[0].id)!)} Selected text:\n${selection}`, original: selection, evidence };
  }
  const scene = scriptBlocks.length ? scriptBlocks.slice(sceneBounds(scriptBlocks, scriptBlocks.length - 1).start) : [];
  const original = fountain(scene).slice(-8000);
  const sceneText = original ? `${bounds ? "Current scene (where the writer's cursor is)" : 'Last scene of the current script'}:\n${original}` : '';
  const selectedText = selection ? `Selected text:\n${selection}` : '';
  const passages = scene.filter(block => block.text.trim()).slice(-48).map(block =>
    `${cite(sources.get(block.id)!)} ${block.text.slice(0, 160)}`);
  const local = [sceneText, selectedText, passages.length ? `Passages:\n${passages.join('\n')}` : ''].filter(Boolean);
  if (boundary === 'scene') return { context: local.join('\n\n'), original, evidence };
  parts.push(...local);
  const episodeIndex = structure?.units.findIndex(unit => unit.id === episode?.id) ?? -1;
  const sourceInScope = (source: SourceRef): boolean => {
    if (source.projectId !== project.id || !structure || (explicitScope && !explicitScope(source))) return false;
    if (structure.mode === 'episodic') {
      const sourceIndex = structure.unitIndexOfSource(source);
      if (sourceIndex < 0 || sourceIndex > episodeIndex) return false;
      if (sourceIndex < episodeIndex || !bounds) return true;
    }
    return source.documentId === document?.id && !!source.sceneId && sceneIds.has(source.sceneId)
      && (!source.blockId || blockIds.has(source.blockId));
  };
  if (!storyProject && project.synopsis) parts.push(`Synopsis: ${project.synopsis}`);
  const pitch = project.modules.pitch as { logline?: string; genre?: string; comps?: string } | undefined;
  if (!storyProject && pitch?.logline) parts.push(`Logline: ${pitch.logline}`);
  if (!storyProject && pitch?.genre) parts.push(`Genre and tone: ${pitch.genre}`);
  if (!storyProject && pitch?.comps) parts.push(`Comparable titles: ${pitch.comps}`);
  if (episode) parts.push(`Current episode: ${episodeCode(episode)} "${episode.title}"`);
  const activeSlot = bounds && structure?.document?.id === document?.id
    ? structure?.scenes.find(slot => slot.scene.id === visibleScenes.at(-1)?.id)
    : undefined;
  const asOfId = structure?.mode === 'episodic' ? episode?.id : activeSlot?.scene.id;
  if (structure && asOfId) {
    const store = getStory(project);
    const canon = store.canon.at(-1);
    const activeData = canon?.data ?? (options.approvedOnly ? { characters: [], points: [] } : store.draft);
    const asOfLabel = structure.mode === 'episodic'
      ? (episode ? ` as of ${episodeCode(episode)}` : '')
      : (activeSlot ? ` as of ${activeSlot.actLabel} · Sc ${activeSlot.scene.number}` : '');
    const scoped = queryStory(project, {
      characters: activeData.characters.filter(item => sourceInScope(item.source)),
      points: activeData.points.filter(item => sourceInScope(item.source)),
      exceptions: []
    }, { asOfId, documentId: document?.id });
    const title = structure.terms.workspaceTitle;
    if (scoped.characters.length || scoped.points.length) parts.push(canon ? 'Story records from approved canon.' : 'Draft story records awaiting canon approval.');
    const tagOf = (source: Parameters<typeof structure.unitCodeOfSource>[0]) => {
      const code = structure.unitCodeOfSource(source);
      return code === 'Script' ? '' : code;
    };
    if (scoped.characters.length) {
      parts.push(`${title} — Characters (spoiler-safe${asOfLabel}):\n${scoped.characters.slice(0, 12).map(person =>
        `- ${person.name} ${cite(person.source)}`
      ).join('\n')}`);
    }
    const rels = relationshipStates(project, scoped.points);
    if (rels.length) {
      const nameOf = (id: string) => scoped.characters.find(person => person.id === id)?.name ?? 'Character';
      parts.push(`${title} — Current relationships:\n${rels.slice(0, 16).map(edge => {
        const tag = tagOf(edge.source);
        return `- ${cite(edge.source)} ${edge.participants.map(nameOf).join(' & ')}: ${edge.relationship} (${edge.title}${tag ? `, ${tag}` : ''})`;
      }).join('\n')}`);
    }
    const openThreads = knowledgeStates(project, scoped.points).filter(item => item.knowledge === 'Unresolved' || item.knowledge === 'Believes');
    if (openThreads.length) {
      parts.push(`${title} — Open story questions:\n${openThreads.slice(0, 8).map(item => {
        const tag = tagOf(item.source);
        return `- ${cite(item.source)} [${item.knowledge}] ${item.title}${tag ? ` (${tag})` : ''}`;
      }).join('\n')}`);
    }
    const recentEvents = sortStory(project, scoped.points.filter(point => point.kind === 'event'), 'reveal').slice(-8);
    if (recentEvents.length) {
      parts.push(`${title} — Major events so far:\n${recentEvents.map(item => {
        const tag = tagOf(item.source);
        return `- ${cite(item.source)} ${tag ? `${tag}: ` : ''}${item.title}${item.detail ? ` — ${item.detail}` : ''}`;
      }).join('\n')}`);
    }
  }
  if (script && scriptBlocks.length) {
    const report = scriptReport({ ...script, blocks: scriptBlocks });
    if (report.characters.length) parts.push(`Characters (by dialogue):\n${report.characters.slice(0, 12).map(item => `- ${item.name}: ${item.speeches} speeches, first in scene ${item.firstScene}`).join('\n')}`);
    if (report.locations.length) parts.push(`Locations: ${report.locations.slice(0, 12).map(item => item.name).join(', ')}`);
  }
  const beats = document?.beats.filter(beat => !storyProject || (beat.source ? sourceInScope(beat.source) : beat.sceneId && sceneIds.has(beat.sceneId)));
  if (beats?.length) {
    const acts = [1, 2, 3].map(act => beats.filter(beat => (beat.act ?? 1) === act));
    parts.push(`Outline:\n${acts.map((beats, index) => beats.length ? `Act ${['I', 'II', 'III'][index]}\n${beats.map(beat => `- ${beat.title}${beat.notes ? `: ${beat.notes}` : ''}`).join('\n')}` : '').filter(Boolean).join('\n')}`);
  }
  if (document && document.kind === 'av' && document.avRows.length) {
    parts.push(`Two-column script:\n${document.avRows.slice(0, 60).map(row => `[${row.durationSeconds}s] VIDEO: ${row.video} | AUDIO: ${row.audio}`).join('\n')}`);
  }
  if (scriptBlocks.length) {
    const sample = fountain(scriptBlocks).slice(0, 4000);
    if (sample && !original.startsWith(sample.slice(0, 200))) parts.push(`Sample of the writer's pages (for voice):\n${sample}`);
  }
  if (!storyProject && options.extra) parts.push(options.extra);
  const context = parts.join('\n\n').slice(0, LIMIT);
  return { context, original, evidence: evidence.filter(item => context.includes(item.tag)) };
}
