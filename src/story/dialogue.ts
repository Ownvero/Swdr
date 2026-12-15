import { sourceFor } from '../model';
import type { Project, SourceRef } from '../model';
import { characterName, words } from '../writing/script-insights';
import { storyEvidenceInScope } from './series-model';
import type { Character, StoryState } from './series-model';
import { storyStructure } from './story-profile';

type Passage = { source: SourceRef; text: string; words: number };
const names = (person: Character) => new Set([person.name, ...person.aliases].map(characterName).filter(Boolean));

/** Match only a unique cue or an alias the writer has supplied. No partial or fuzzy identity inference. */
export function characterDialogue(project: Project, data: StoryState, person: Character) {
  const known = names(person);
  const ambiguous = new Set<string>();
  const duplicates = data.characters.filter(other => {
    if (other.id === person.id) return false;
    const shared = [...names(other)].filter(name => known.has(name));
    for (const name of shared) ambiguous.add(name);
    return shared.length > 0;
  });
  const visible = storyEvidenceInScope(project, data.scope ?? {});
  const structure = storyStructure(project, data.scope?.documentId ?? person.source.documentId);
  const order = new Map(structure.units.map((item, index) => [item.id, index]));
  const docs = structure.mode === 'script' ? [structure.document] : project.documents
    .filter(doc => doc.episodeId && order.has(doc.episodeId))
    .sort((a, b) => order.get(a.episodeId!)! - order.get(b.episodeId!)!);
  const passages: Passage[] = [];
  const cues: SourceRef[] = [];
  const scenes = new Map<string, SourceRef>();
  const phrases = new Map<string, Passage[]>();
  let total = 0, count = 0;
  for (const doc of docs) {
    if (!doc || doc.kind === 'av') continue;
    let sceneId: string | undefined, inScope = false, speaking = false;
    for (const block of doc.blocks) {
      if (block.kind === 'scene') {
        sceneId = block.sceneId ?? block.id;
        inScope = visible(sourceFor(project, doc, { sceneId, blockId: block.id }));
        speaking = false;
      }
      if (!inScope || !sceneId) continue;
      if (block.kind === 'character') {
        const cue = characterName(block.text);
        speaking = known.has(cue) && !ambiguous.has(cue);
        if (speaking) {
          const source = sourceFor(project, doc, { sceneId, blockId: block.id });
          cues.push(source);
          const sceneKey = doc.id + '/' + sceneId;
          if (!scenes.has(sceneKey)) scenes.set(sceneKey, source);
        }
      } else if (block.kind === 'dialogue') {
        const length = words(block.text);
        total += length;
        if (!speaking || !length) continue;
        const passage = { text: block.text, words: length, source: sourceFor(project, doc, { sceneId, blockId: block.id }) };
        count += length;
        passages.push(passage);
        const tokens = block.text.toLocaleLowerCase('en-GB').match(/[\p{L}\p{N}'’-]+/gu) ?? [];
        const seen = new Set<string>();
        for (let i = 2; i < tokens.length; i++) {
          const phrase = tokens.slice(i - 2, i + 1).join(' ');
          if (seen.has(phrase)) continue;
          seen.add(phrase);
          const occurrences = phrases.get(phrase) ?? [];
          occurrences.push(passage);
          phrases.set(phrase, occurrences);
        }
      } else if (block.kind !== 'parenthetical' && block.kind !== 'note') {
        speaking = false;
      }
    }
  }
  return {
    cues, passages, duplicates, scenes: [...scenes.values()], total, words: count,
    recurring: [...phrases.entries()].filter(([, values]) => values.length > 1)
      .sort(([, a], [, b]) => b.length - a.length).slice(0, 5),
    share: total ? Math.round(count / total * 1000) / 10 : 0
  };
}
