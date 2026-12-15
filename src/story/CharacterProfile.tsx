import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useMemo } from 'react';
import type { Project, WorkspaceViewProps } from '../model';
import { characterDialogue } from './dialogue';
import { CharacterAvatar } from './Portrait';
import type { Character, StoryState } from './series-model';
import { SourceButton, Split } from './StoryControls';

/** The same projected person and exact source links as the detailed dossier. */
export function CharacterProfile({ project, data, person, onOpen }: {
  project: Project;
  data: StoryState;
  person: Character;
  onOpen: WorkspaceViewProps['onOpenSource'];
}) {
  const voice = useMemo(() => characterDialogue(project, data, person), [project, data, person]);
  return <Split ratio={[4, 8]} main={<VStack gap={3} hAlign="start">
    <VStack width="min(100%,18rem)">
      <CharacterAvatar project={project} character={person} size="fill" shape="rounded" decorative />
    </VStack>
    <Heading level={2}>Introduction</Heading>
    <SourceButton project={project} source={person.source} onOpen={onOpen} />
    {person.bio && <Text>{person.bio}</Text>}
    {person.aliases.length > 0 && <Text color="secondary">{person.aliases.join(' · ')}</Text>}
    {data.scope?.asOfId && <Text color="secondary">Photos and writer notes are hidden in audience mode.</Text>}
    {person.notes && <><Heading level={2}>Writer notes</Heading><Text>{person.notes}</Text></>}
  </VStack>} side={<VStack gap={3} hAlign="start" as="section" aria-label="Dialogue evidence">
    <Heading level={2}>Dialogue</Heading>
    <Text>{voice.scenes.length} speaking scenes · {voice.words} words · {voice.share}% of dialogue</Text>
    {voice.duplicates.length > 0 && <Text color="secondary">Shared names are excluded. Check the aliases in your profiles.</Text>}
    {voice.passages.slice(0, 5).map(line => <VStack key={line.source.documentId + line.source.blockId} gap={1} className="evidence-line" hAlign="start">
      <Text>{line.text}</Text>
      <SourceButton project={project} source={line.source} onOpen={onOpen} />
    </VStack>)}
    {!voice.passages.length && <Text color="secondary">No matching dialogue in this view. Add a cue name to the profile’s aliases to connect a line.</Text>}
  </VStack>} />;
}
