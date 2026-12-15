import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ArrowRight } from 'lucide-react';
import type { Project, WorkspaceViewProps } from '../model';
import { Glyph, SourceButton, Split } from './StoryControls';
import { CharacterAvatar } from './Portrait';
import type { StoryState } from './series-model';
import { sortStory } from './series-model';
import type { StoryCheck } from './series-analysis';
import type { StoryStructure, StoryUnit } from './story-profile';

export function StoryOverview({ advanced, project, data, structure, units, checks, conflicts, onOpen, onDossier, onTab }: {
  advanced: boolean; project: Project; data: StoryState; structure: StoryStructure; units: StoryUnit[];
  checks: StoryCheck[]; conflicts: number; onOpen: WorkspaceViewProps['onOpenSource'];
  onDossier: (id: string) => void;
  onTab: (name: 'Characters' | 'Event ledger' | 'Story map' | 'Arcs and continuity') => void;
}) {
  const appearances = new Map<string, Set<string>>();
  for (const point of data.points) for (const id of point.participants) {
    if (!appearances.has(id)) appearances.set(id, new Set());
    appearances.get(id)!.add(point.source.sceneId ?? point.source.blockId ?? point.id);
  }
  const count = (id: string) => appearances.get(id)?.size ?? 0;
  const ensemble = data.characters.slice().sort((a, b) => count(b.id) - count(a.id)).slice(0, 6);
  const events = sortStory(project, data.points.filter(row => row.kind === 'event'), 'reveal');
  const byThread = new Map<string, typeof events[number]>();
  for (const record of sortStory(project, data.points.filter(point => point.storyline), 'reveal')) {
    byThread.delete(record.storyline!);
    byThread.set(record.storyline!, record);
  }
  const questions = checks.filter(check => check.kind === 'open-thread');
  const scope = data.scope;
  const limited = scope?.asOfId || scope?.episodeId || scope?.season || scope?.sceneId;
  const opening = events[0];
  const premise = !limited && project.synopsis ? project.synopsis : undefined;
  const end = units.at(-1);
  const chapters = structure.mode === 'episodic' ? 'episodes' : structure.bucketed ? 'sequences' : 'scenes';
  const more = <Glyph icon={ArrowRight} size="xsm" />;
  return <VStack as="section" aria-label="Story overview" className="story-overview" gap={5}>
    <Split ratio={[7,5]} main={<VStack gap={3} hAlign="start">
      <Text type="label" color="accent">{premise ? 'Premise' : opening ? 'Opening event' : 'Story so far'}</Text>
      <Heading level={2}>{premise || opening?.title || (ensemble.length ? project.title : 'Start with a scene')}</Heading>
      {!premise && opening && <>
        {opening.detail && <Text>{opening.detail}</Text>}
        <SourceButton project={project} source={opening.source} onOpen={onOpen} />
      </>}
      {!opening && !premise && <Text color="secondary">{ensemble.length
        ? 'Choose a character to explore their introduction and dialogue.'
        : 'Write a scene with a speaking character, then scan the script to review the cast. You can also add a record by hand.'}</Text>}
    </VStack>} side={<VStack className="story-progress" gap={3} hAlign="start">
      <Text type="label">{units.length} {units.length === 1 ? structure.terms.unitSingular : chapters} in view{end ? ' · Through ' + end.code : ''}</Text>
      {units.length > 0 && <svg className="story-track" aria-hidden="true" viewBox={`0 0 ${units.length * 10} 12`} preserveAspectRatio="none">
        {units.map((unit,index) => <rect key={unit.id} x={index*10} width="9" y="0" height="12" fill={unit.groupNumber%2 ? 'var(--color-accent)' : 'var(--color-info)'} />)}
      </svg>}
      {advanced ? <>
        <Text color="secondary">{events.length} recorded events · {questions.length} open questions</Text>
        <Button label={conflicts ? `Review ${conflicts} potential conflict${conflicts === 1 ? '' : 's'}` : 'Review continuity'} size="sm" onClick={() => onTab('Arcs and continuity')} endContent={more}/>
      </> : <Text color="secondary">{data.characters.length} characters · {events.length} recorded events</Text>}
    </VStack>} />
    {!!ensemble.length && <VStack gap={3}>
      <HStack align="center" justify="between" wrap="wrap">
        <Heading level={2}>Central characters</Heading>
        <Button label={`All characters (${data.characters.length})`} size="sm" variant="ghost" endContent={more} onClick={() => onTab('Characters')}/>
      </HStack>
      <section className="overview-cast">
        {ensemble.map(character => <button key={character.id} type="button" aria-label={`View ${character.name}’s profile`} onClick={() => onDossier(character.id)}>
          <CharacterAvatar project={project} character={character} size="fill" shape="rounded" decorative />
          <strong>{character.name}</strong>
          <Text type="supporting" color="secondary">{count(character.id)} mapped {count(character.id) === 1 ? 'scene' : 'scenes'}</Text>
        </button>)}
      </section>
    </VStack>}
    {advanced && <Split ratio={[7,5]} main={<VStack gap={2}>
      <HStack justify="between" align="center"><Heading level={2}>Recent events</Heading>
        <Button size="sm" label="Full timeline" variant="ghost" endContent={more} onClick={() => onTab('Event ledger')}/></HStack>
      {events.slice(-4).reverse().map(point => <VStack key={point.id} className="evidence-line" gap={1} hAlign="start">
        <Text weight="semibold">{point.title}</Text>
        <SourceButton project={project} source={point.source} onOpen={onOpen}/>
      </VStack>)}
      {!events.length && <Text color="secondary">No events recorded in this selection.</Text>}
    </VStack>} side={<VStack gap={2}>
      <HStack justify="between" align="center"><Heading level={2}>{byThread.size ? 'Active storylines' : 'Open questions'}</Heading>
        <Button size="sm" label="View threads" variant="ghost" onClick={() => onTab('Story map')} endContent={more}/></HStack>
      {Array.from(byThread.values()).reverse().slice(0,3).map(point => <VStack key={point.id} className="evidence-line" gap={1} hAlign="start">
        <Text weight="semibold">{point.storyline}</Text>
        <Text color="secondary">{point.title}</Text>
        <SourceButton project={project} source={point.source} onOpen={onOpen}/>
      </VStack>)}
      {byThread.size > 0 && <Heading level={2}>Open questions</Heading>}
      {questions.slice(0,4).map(check => <VStack key={check.id} className="evidence-line" gap={1} hAlign="start">
        <Text weight="semibold">{check.title}</Text>
        {check.records.map(row => <SourceButton key={row.id} project={project} source={row.source} onOpen={onOpen}/>)}
      </VStack>)}
      {!questions.length && <Text color="secondary">A belief or an unresolved fact will appear here until the story answers it.</Text>}
    </VStack>}/>}
  </VStack>;
}
