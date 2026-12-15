import type { DocumentModel, Project } from '../model';
import { storyChecks, storyNetwork } from './series-analysis';
import type { StoryState } from './series-model';
import type { StoryUnit } from './story-profile';

export interface StoryRequest {
  project: Project;
  data: StoryState;
  units: StoryUnit[];
}

export function analyseStory({ project, data, units }: StoryRequest) {
  return {
    checks: storyChecks(project, data, units, data.scope?.documentId),
    network: storyNetwork(project, data)
  };
}

export type StoryAnalysis = ReturnType<typeof analyseStory>;

export function needsBackgroundIndex({ project, data }: StoryRequest): boolean {
  return data.characters.length >= 32 || data.points.length >= 250 || project.episodes.length >= 24
    || project.documents.reduce((total, doc) => total + doc.blocks.length, 0) >= 3000;
}

// Only the script, structure and cited revisions are needed for local analysis.
// Exclude private casting data, photos, other modules and the rest of the archive.
export function workerRequest({ project, data, units }: StoryRequest): StoryRequest {
  const revisions = new Set([...data.characters, ...data.points].map(item => item.source.revisionId));
  const script = (doc: DocumentModel): DocumentModel => ({
    id: doc.id, title: doc.title, kind: doc.kind, paper: doc.paper, revisionId: doc.revisionId,
    episodeId: doc.episodeId, blocks: doc.blocks, beats: doc.beats, avRows: []
  });
  return {
    project: {
      id: project.id, kind: project.kind, title: project.title, synopsis: '',
      createdAt: project.createdAt, updatedAt: project.updatedAt, episodes: project.episodes,
      documents: project.documents.map(script), assets: [], modules: {},
      snapshots: project.snapshots.filter(item => revisions.has(item.document.revisionId))
        .map(item => ({ ...item, document: script(item.document) }))
    },
    // queryStory uses a non-enumerable boundary. An implicit spread or structured
    // clone would silently remove it and permit future shared scenes in the graph.
    data: {
      scope: data.scope, points: data.points, exceptions: [],
      characters: data.characters.map(({ id, name, aliases, source }) =>
        ({ id, name, aliases, source, role: '', conflict: '', motivation: '' }))
    },
    units
  };
}
