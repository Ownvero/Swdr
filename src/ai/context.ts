/**
 * The project context the AI partner works from: the story bible, characters, outline, the scene the
 * writer is in, and a sample of their own pages for voice. Built on the device from the project.
 */
import { sceneList } from '../model';
import type { Block, DocumentModel, Project, SourceRef } from '../model';
import { getStory, knowledgeStates, queryStory, relationshipStates, sortStory, storySourceInScope } from '../story/series-model';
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

interface ContextOptions {
  blockId?: string;
  selection?: string;
  selectionAnchorId?: string;
  extra?: string;
  storyAsOf?: string;
}

export function aiContext(project: Project, document: DocumentModel | undefined, options: ContextOptions = {}): string {
  const parts: string[] = [`Project: ${project.title} (${project.kind})`];
  const storyProject = isStoryProject(project);
  const structure = storyProject ? storyStructure(project, document?.id) : undefined;
  const explicitScope = structure && options.storyAsOf
    ? storySourceInScope(project, { asOfId: options.storyAsOf, documentId: document?.id })
    : undefined;
  if (explicitScope && (!document || !explicitScope(exactSource(project, document, options.blockId)))) return parts[0];
  const episode = project.episodes.find(item => item.id === document?.episodeId);
  const cursor = document?.blocks.findIndex(block => block.id === options.blockId) ?? -1;
  const bounds = document && cursor >= 0 ? sceneBounds(document.blocks, cursor) : undefined;
  const script = document?.kind !== 'av' ? document : undefined;
  const scriptBlocks = script && (bounds || !storyProject || episode) ? script.blocks.slice(0, bounds?.end) : [];
  const visibleScenes = script ? sceneList({ ...script, blocks: scriptBlocks }) : [];
  const sceneIds = new Set(visibleScenes.map(scene => scene.id));
  const blockIds = new Set(scriptBlocks.map(block => block.id));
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
  if (pitch?.genre) parts.push(`Genre and tone: ${pitch.genre}`);
  if (pitch?.comps) parts.push(`Comparable titles: ${pitch.comps}`);
  if (episode) parts.push(`Current episode: ${episodeCode(episode)} "${episode.title}"`);
  const activeSlot = bounds && structure?.document?.id === document?.id
    ? structure?.scenes.find(slot => slot.scene.id === visibleScenes.at(-1)?.id)
    : undefined;
  const asOfId = structure?.mode === 'episodic' ? episode?.id : activeSlot?.scene.id;
  if (structure && asOfId) {
    const store = getStory(project);
    const canon = store.canon.at(-1);
    const activeData = canon?.data ?? store.draft;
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
        `- ${person.name}`
      ).join('\n')}`);
    }
    const rels = relationshipStates(project, scoped.points);
    if (rels.length) {
      const nameOf = (id: string) => scoped.characters.find(person => person.id === id)?.name ?? 'Character';
      parts.push(`${title} — Current relationships:\n${rels.slice(0, 16).map(edge => {
        const tag = tagOf(edge.source);
        return `- ${edge.participants.map(nameOf).join(' & ')}: ${edge.relationship} (${edge.title}${tag ? `, ${tag}` : ''})`;
      }).join('\n')}`);
    }
    const openThreads = knowledgeStates(project, scoped.points).filter(item => item.knowledge === 'Unresolved' || item.knowledge === 'Believes');
    if (openThreads.length) {
      parts.push(`${title} — Open story questions:\n${openThreads.slice(0, 8).map(item => {
        const tag = tagOf(item.source);
        return `- [${item.knowledge}] ${item.title}${tag ? ` (${tag})` : ''}`;
      }).join('\n')}`);
    }
    const recentEvents = sortStory(project, scoped.points.filter(point => point.kind === 'event'), 'reveal').slice(-8);
    if (recentEvents.length) {
      parts.push(`${title} — Major events so far:\n${recentEvents.map(item => {
        const tag = tagOf(item.source);
        return `- ${tag ? `${tag}: ` : ''}${item.title}${item.detail ? ` — ${item.detail}` : ''}`;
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
    const scene = fountain(scriptBlocks.slice((bounds ?? sceneBounds(scriptBlocks, scriptBlocks.length - 1)).start));
    if (scene) parts.push(`${bounds ? "Current scene (where the writer's cursor is)" : 'Last scene of the current script'}:\n${scene.slice(-8000)}`);
    const sample = fountain(scriptBlocks).slice(0, 4000);
    if (sample && !scene.startsWith(sample.slice(0, 200))) parts.push(`Sample of the writer's pages (for voice):\n${sample}`);
  }
  const selectionInScope = !storyProject || (cursor >= 0 && (!options.selectionAnchorId || blockIds.has(options.selectionAnchorId)));
  if (selectionInScope && options.selection?.trim()) parts.push(`Selected text:\n${options.selection.trim().slice(0, 6000)}`);
  if (!storyProject && options.extra) parts.push(options.extra);
  const text = parts.join('\n\n');
  return text.length > LIMIT ? text.slice(0, LIMIT) : text;
}
