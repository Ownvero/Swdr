import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Divider } from '@astryxdesign/core/Divider';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Item } from '@astryxdesign/core/Item';
import { Link } from '@astryxdesign/core/Link';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { Slider } from '@astryxdesign/core/Slider';
import { RelationshipCanvas } from './RelationshipCanvas';
import { matchingTurns } from './relationship-layout';
import { VStack } from '@astryxdesign/core/VStack';
import {
  ArrowLeftRight, ArrowRight, BookOpen, Clapperboard, Compass, Flame, Flag, MessageSquare, Plus, Target, Users, X
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Project, WorkspaceViewProps } from '../model';
import {
  allPairConnections, characterConnections, characterSummaryStats, findCastMatch, pairKey
} from './series-analysis';
import type { CastPairSummary, PairConnection } from './series-analysis';
import { RELATIONSHIPS, sortStory } from './series-model';
import type { Character, RelationshipState, StoryPoint, StoryScope } from './series-model';
import type { StoryStructure, StoryUnit } from './story-profile';
import { Choice, Glyph, Pane, SourceButton, Split } from './StoryControls';
import { CanonBadge, CharacterAvatar, EpisodeChip, PointRows, QuietDotTag, relationshipStyle, stateTag } from './StoryParts';
import type { CanonLookup, PointPrefill } from './StoryParts';

type InspectorTab = 'Connections' | 'Overview' | 'Journey' | 'Scenes' | 'Notes';

const HONORIFICS = new Set(['dr.', 'dr', 'mr.', 'mr', 'mrs.', 'mrs', 'ms.', 'ms', 'miss', 'prof.', 'prof', 'sir', 'lord', 'lady', 'director', 'inspector', 'judge', 'captain', 'detective', 'agent', 'officer', 'rev.', 'father', 'sister']);

function shortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2 && HONORIFICS.has(parts[0].toLowerCase())) return parts[1];
  return parts[0] ?? name;
}

export function RelationshipWeb({
  project,
  structure,
  scope,
  units = structure.units,
  onAsOfChange,
  person,
  characters,
  edges,
  points,
  interactions,
  select,
  dossier,
  onOpen,
  onEdit,
  onCreatePoint,
  states
}: {
  project: Project;
  structure: StoryStructure;
  scope?: StoryScope;
  units?: StoryUnit[];
  onAsOfChange?: (id: string) => void;
  person?: Character;
  characters: Character[];
  edges: StoryPoint[];
  points: StoryPoint[];
  interactions: StoryPoint[];
  select: (id: string) => void;
  dossier: (id: string) => void;
  onOpen: WorkspaceViewProps['onOpenSource'];
  onEdit?: (point: StoryPoint) => void;
  onCreatePoint?: (prefill: PointPrefill) => void;
  states: CanonLookup;
}) {
  const [category, setCategory] = useState('');
  const [mode, setMode] = useState<'focus' | 'cast' | 'groups' | 'list'>('focus');
  const [partners, setPartners] = useState({ focus: true, cast: false, groups: false, list: true });
  const [pair, setPair] = useState('');
  const [limit, setLimit] = useState(32);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('Connections');
  const dataSnapshot = useMemo(() => ({ characters, points, scope, exceptions: [] }), [characters, points, scope]);
  const allPairs = useMemo(
    () => allPairConnections(project, dataSnapshot, structure.document?.id),
    [project, dataSnapshot, structure.document?.id]
  );
  const connections = useMemo(
    () => person ? characterConnections(project, dataSnapshot, person.id, structure.document?.id) : [],
    [project, dataSnapshot, person, structure.document?.id]
  );
  const bonds = useMemo(() => [...new Set(edges.map(item => item.bond).filter((bond): bond is string => Boolean(bond)))].sort(), [edges]);
  const filter = category.startsWith('bond:') && !bonds.includes(category.slice(5)) ? '' : category;
  const focused = mode === 'focus';
  const showScenePartners = partners[mode];
  const filteredPairs = useMemo(() => allPairs.filter(summary => {
    if (focused && summary.a.id !== person?.id && summary.b.id !== person?.id) return false;
    if (filter) return matchingTurns(summary, filter).length > 0;
    return showScenePartners || summary.mutual || summary.aToB || summary.bToA;
  }), [allPairs, filter, focused, person, showScenePartners]);
  const linked = useMemo(() => new Set(filteredPairs.flatMap(item => [item.a.id, item.b.id])), [filteredPairs]);
  const people = useMemo(() => {
    if (!person || !focused) return characters;
    return [person, ...characters.filter(item => item.id !== person.id && linked.has(item.id))];
  }, [person, characters, focused, linked]);
  const groups = useMemo(() => {
    const grouped = new Map<string, CastPairSummary[]>();
    if (mode !== 'list' && mode !== 'groups') return grouped;
    const name = (item: CastPairSummary) => mode === 'list' ? '' : item.bond || 'No bond specified';
    const sorted = [...filteredPairs].sort((a, b) => name(a).localeCompare(name(b)) || a.a.name.localeCompare(b.a.name)
      || a.b.name.localeCompare(b.b.name));
    for (const item of sorted.slice(0, limit)) {
      const group = grouped.get(name(item)) ?? [];
      group.push(item);
      grouped.set(name(item), group);
    }
    return grouped;
  }, [filteredPairs, mode, limit]);

  const code = (point: StoryPoint) => structure.unitCodeOfSource(point.source);
  const selectedSummary = pair ? allPairs.find(item => item.pairKey === pair) : undefined;
  const selectedTurns = selectedSummary?.relationshipTurns ?? [];
  const pairPeople = selectedSummary ? [selectedSummary.a, selectedSummary.b] : [];
  const pairInteractions = selectedSummary?.interactions ?? [];
  const visibleFormalEdges = edges.filter(edge =>
    (!filter || edge.relationship === filter || 'bond:' + edge.bond === filter)
    && (!focused || (person && edge.participants.includes(person.id)))
  );
  const cursor = scope?.asOfId ? units.findIndex(item => item.id === scope.asOfId) : units.length - 1;
  const changePerson = (id: string) => { select(id); setPair(''); };

  // Character quick-inspector datasets (memoized)
  const personPoints = useMemo(
    () => person ? sortStory(project, points.filter(point => point.participants.includes(person.id)), 'reveal') : [],
    [project, points, person]
  );
  const personEvents = useMemo(() => personPoints.filter(point => point.kind === 'event' || point.kind === 'arc'), [personPoints]);
  const personAppearances = useMemo(() => personPoints.filter(point => point.kind === 'appearance'), [personPoints]);
  const personStats = useMemo(
    () => person ? characterSummaryStats(project, dataSnapshot, person.id, structure.document?.id) : undefined,
    [project, dataSnapshot, person, structure.document?.id]
  );
  const castLink = useMemo(() => person ? findCastMatch(project, person) : undefined, [project, person]);

  const graphPanel = <Pane label="Relationship web" padding={3}>
    <HStack align="center" gap={2} wrap="wrap">
      <SegmentedControl label="Web layout" size="sm" value={mode}
        onChange={value => { setMode(value as typeof mode); setLimit(32); setPair(''); }}>
        <SegmentedControlItem value="focus" label="Focus" />
        <SegmentedControlItem value="cast" label="Whole cast" />
        <SegmentedControlItem value="groups" label="Groups" />
        <SegmentedControlItem value="list" label="List" />
      </SegmentedControl>
      <ToggleButton size="sm" label="Scene partners" isIconOnly icon={<Glyph icon={Clapperboard} />}
        tooltip="Include shared scenes and interactions without an assigned relationship"
        isDisabled={Boolean(filter)} isPressed={showScenePartners && !filter}
        onPressedChange={value => { setPartners({ ...partners, [mode]: value }); setPair(''); }}
      />
      {person && characters.length > 1 && <Choice
        label="Selected character" isLabelHidden size="sm" width="10rem"
        value={person.id} onChange={changePerson}
        options={characters.map(item => ({ value: item.id, label: item.name }))}
      />}
      <Choice
        label="Relationship type" isLabelHidden size="sm" width="10.5rem"
        value={filter}
        onChange={value => { setCategory(value); setPair(''); setLimit(32); }}
        options={[{ value: '', label: 'All relationships' }, ...RELATIONSHIPS.map(state => ({ value: state, label: state })),
          ...bonds.map(bond => ({ value: 'bond:' + bond, label: bond }))]}
      />
    </HStack>
    {onAsOfChange && units.length > 1 && cursor >= 0 && !scope?.sceneId &&
      <HStack gap={3} align="center">
        <Text type="supporting" color="secondary">Reveal</Text>
        <Slider label="Relationship reveal" isLabelHidden min={0} max={units.length - 1} step={1}
          value={cursor} formatValue={value => units[value]?.code ?? ''} valueDisplay="text"
          containerStyle={{ flex: 1, minWidth: 0 }}
          marks={units.flatMap((unit, index) => unit.isGroupStart && index > 0 ? [{ value: index }] : [])}
          onChange={(value: number) => { if (units[value]) onAsOfChange(units[value].id); }} />
      </HStack>}
    {person ? <>
      {mode === 'focus' || mode === 'cast' ? <RelationshipCanvas
        project={project} person={person} people={people} selected={selectedSummary?.pairKey ?? ''}
        pairs={filteredPairs} filter={filter} focused={focused} states={states}
        select={changePerson} inspect={setPair} dossier={dossier} />
        : <VStack gap={3} role="region" aria-label={mode === 'groups' ? 'Pairs by bond' : 'Relationship list'}>
          {[...groups].map(([title, entries]) => <VStack key={title} gap={1}>
            {title && <Heading level={3}>{title}</Heading>}
            {entries.map(entry => <Item key={entry.pairKey} density="compact"
              label={<HStack gap={2} align="center">
                <CharacterAvatar project={project} character={entry.a} size={32} decorative />
                <CharacterAvatar project={project} character={entry.b} size={32} decorative />
                <Link onClick={() => setPair(entry.pairKey)}>{entry.a.name} &amp; {entry.b.name}</Link>
              </HStack>}
              description={matchingTurns(entry, filter).map(turn => turn.direction === 'directed'
                ? shortName(turn.participants[0] === entry.a.id ? entry.a.name : entry.b.name) + ' → ' + turn.relationship
                : '↔ ' + turn.relationship).join(' · ') || (entry.interactions.length ? 'Recorded interaction' : 'Shared scene')}
              endContent={<Button label="Inspect" size="sm" variant="ghost" onClick={() => setPair(entry.pairKey)} />}
            />)}
          </VStack>)}
          {filteredPairs.length > limit && <Button label="Show more pairs" size="sm" onClick={() => setLimit(limit + 32)} />}
        </VStack>}
      {!filteredPairs.length && <Text type="supporting" color="secondary">
        {filter ? 'No connections match this filter.' : 'No connections yet. Add a relationship or include scene partners.'}
      </Text>}
      {visibleFormalEdges.length > 0 && <Collapsible
        defaultIsOpen={false}
        trigger={<HStack gap={2} align="center">
          <Glyph icon={BookOpen} color="secondary" />
          <Text weight="medium">Relationship sources</Text>
          <Badge variant="neutral" label={String(visibleFormalEdges.length)} />
        </HStack>}
      >
        <VStack as="ul" gap={0} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {visibleFormalEdges.map((edge, idx) => {
            const p0 = characters.find(item => item.id === edge.participants[0]);
            const p1 = characters.find(item => item.id === edge.participants[1]);
            const title = edge.direction === 'directed' && p0 && p1
              ? `${p0.name} → ${p1.name}`
              : [p0?.name, p1?.name].filter(Boolean).join(' ↔ ');
            return <VStack as="li" key={edge.id} gap={0} style={{ listStyle: 'none' }}>
              {idx > 0 && <Divider />}
              <Item
                density="compact"
                label={<HStack gap={2} align="center" wrap="wrap">
                  <Link onClick={() => setPair(pairKey(edge.participants))}>
                    <Text weight="semibold">{title}</Text>
                  </Link>
                  {stateTag(edge)}
                </HStack>}
                description={edge.title}
                endContent={<HStack gap={1.5} align="center">
                  <SourceButton project={project} source={edge.source} onOpen={onOpen} />
                  {onEdit && <Button size="sm" variant="ghost" label="Edit" onClick={() => onEdit(edge)} />}
                </HStack>}
              />
            </VStack>;
          })}
        </VStack>
      </Collapsible>}
    </> : <Text color="secondary">Add a character and connect two characters to see their relationship web.</Text>}
  </Pane>;

  const statusVariantOf = (state: RelationshipState): 'accent' | 'success' | 'error' | 'warning' | 'neutral' =>
    state === 'Trust' ? 'accent'
      : state === 'Alliance' ? 'success'
      : state === 'Conflict' || state === 'Betrayal' ? 'error'
      : state === 'Pressure' ? 'warning'
      : 'neutral';

  const renderConnectionRow = (conn: PairConnection, idx: number) => {
    const isMutualOnly = !conn.asymmetric && Boolean(conn.mutual);
    const metaParts: string[] = [];
    if (conn.bond) metaParts.push(conn.bond);
    if (conn.interactions.length > 0) metaParts.push(`${conn.interactions.length} interaction${conn.interactions.length === 1 ? '' : 's'}`);
    if (conn.sharedScenes > 0) metaParts.push(`${conn.sharedScenes} shared scene${conn.sharedScenes === 1 ? '' : 's'}`);
    return <VStack as="li" key={conn.pairKey} gap={0} style={{ listStyle: 'none' }}>
      {idx > 0 && <Divider />}
      <VStack gap={1.5} style={{ paddingBlock: 'var(--spacing-2-5)' }}>
        <HStack gap={2} align="center" justify="between" wrap="wrap">
          <HStack gap={2} align="center" style={{ minWidth: 0, flex: 1 }}>
            <CharacterAvatar project={project} character={conn.other} size={32} decorative />
            <VStack gap={0} style={{ minWidth: 0 }}>
              <Link onClick={() => setPair(conn.pairKey)}>
                <Text weight="semibold" size="sm">{conn.other.name}</Text>
              </Link>
              <Text type="supporting" color="secondary" size="xsm" maxLines={1}>
                {metaParts.join(' · ') || conn.other.role || 'Connected character'}
              </Text>
            </VStack>
          </HStack>
          <HStack gap={1} align="center">
            {!conn.primaryState && onCreatePoint && person && (
              <Button
                size="sm"
                variant="ghost"
                label="Set type"
                onClick={() => onCreatePoint({
                  kind: 'relationship',
                  participants: [person.id, conn.other.id],
                  direction: 'mutual',
                  source: conn.firstSharedSource
                })}
              />
            )}
            <Button size="sm" variant="ghost" label="Inspect" onClick={() => setPair(conn.pairKey)} />
          </HStack>
        </HStack>

        {/* Show BOTH directions clearly with restrained semantic dots */}
        <HStack gap={1.5} align="center" wrap="wrap">
          {isMutualOnly && conn.mutual?.relationship && (
            <QuietDotTag
              dotColor={relationshipStyle[conn.mutual.relationship].stroke}
              label={`↔ ${conn.mutual.relationship}${conn.bond ? ` · ${conn.bond}` : ''}`}
            />
          )}
          {conn.asymmetric && person && <>
            {conn.outgoing?.relationship && (
              <QuietDotTag
                dotColor={relationshipStyle[conn.outgoing.relationship].stroke}
                label={`${shortName(person.name)} → ${shortName(conn.other.name)}: ${conn.outgoing.relationship}`}
              />
            )}
            {conn.incoming?.relationship && (
              <QuietDotTag
                dotColor={relationshipStyle[conn.incoming.relationship].stroke}
                label={`${shortName(conn.other.name)} → ${shortName(person.name)}: ${conn.incoming.relationship}`}
              />
            )}
            {conn.mutual?.relationship && (
              <QuietDotTag
                dotColor={relationshipStyle[conn.mutual.relationship].stroke}
                label={`↔ ${conn.mutual.relationship}`}
              />
            )}
          </>}
          {!conn.primaryState && (
            <QuietDotTag label="Relationship type not set" />
          )}
        </HStack>
      </VStack>
    </VStack>;
  };

  const inspectorPanel = selectedSummary && pairPeople.length === 2 ? (
    <Card role="complementary" aria-label="Relationship history" padding={5} elevation="low">
      <VStack gap={4}>
        <HStack gap={3} justify="between" align="start">
          <HStack gap={3} align="center">
            <HStack gap={1} align="center">
              {pairPeople.map(item => <CharacterAvatar key={item.id} project={project} character={item} size={40} decorative />)}
            </HStack>
            <VStack gap={0.5}>
              <Heading level={2}>{pairPeople.map(item => shortName(item.name)).join(' & ')}</Heading>
              <HStack gap={1.5} align="center" wrap="wrap">
                {selectedSummary.bond && <QuietDotTag label={selectedSummary.bond} />}
                <Text type="supporting" color="secondary" size="xsm" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {selectedTurns.length > 0
                    ? `${selectedTurns.length} turn${selectedTurns.length === 1 ? '' : 's'}`
                    : 'No formal relationship yet'}
                  {selectedSummary.sharedScenes > 0 ? ` · ${selectedSummary.sharedScenes} shared scene${selectedSummary.sharedScenes === 1 ? '' : 's'}` : ''}
                </Text>
              </HStack>
            </VStack>
          </HStack>
          <IconButton variant="ghost" label="Close relationship history" icon={<Glyph icon={X} />} onClick={() => setPair('')} />
        </HStack>

        {/* Both-ways stance summary card */}
        <Card variant="muted" padding={3}>
          <VStack gap={2}>
            <HStack gap={1.5} align="center">
              <Glyph icon={ArrowLeftRight} size="xsm" color="secondary" />
              <Text type="label" color="secondary">Both sides of this relationship</Text>
            </HStack>
            {selectedSummary.asymmetric && selectedSummary.mutual?.relationship &&
              <Text size="sm">Mutual · {selectedSummary.mutual.relationship}</Text>}
            {selectedSummary.asymmetric ? (
              <VStack gap={1.5}>
                <HStack gap={2} align="center" justify="between" wrap="wrap">
                  <Text size="sm" weight="medium">{shortName(selectedSummary.a.name)} → {shortName(selectedSummary.b.name)}</Text>
                  {selectedSummary.aToB?.relationship ? (
                    <QuietDotTag dotColor={relationshipStyle[selectedSummary.aToB.relationship].stroke} label={selectedSummary.aToB.relationship} />
                  ) : onCreatePoint ? (
                    <Button size="sm" variant="ghost" label="Set stance" onClick={() => onCreatePoint({
                      kind: 'relationship',
                      participants: [selectedSummary.a.id, selectedSummary.b.id],
                      direction: 'directed',
                      bond: selectedSummary.bond,
                      source: selectedSummary.firstSharedSource
                    })} />
                  ) : <Text type="supporting" color="secondary" size="xsm">Not set</Text>}
                </HStack>
                <HStack gap={2} align="center" justify="between" wrap="wrap">
                  <Text size="sm" weight="medium">{shortName(selectedSummary.b.name)} → {shortName(selectedSummary.a.name)}</Text>
                  {selectedSummary.bToA?.relationship ? (
                    <QuietDotTag dotColor={relationshipStyle[selectedSummary.bToA.relationship].stroke} label={selectedSummary.bToA.relationship} />
                  ) : onCreatePoint ? (
                    <Button size="sm" variant="ghost" label="Set reverse" onClick={() => onCreatePoint({
                      kind: 'relationship',
                      participants: [selectedSummary.b.id, selectedSummary.a.id],
                      direction: 'directed',
                      bond: selectedSummary.bond,
                      source: selectedSummary.firstSharedSource
                    })} />
                  ) : <Text type="supporting" color="secondary" size="xsm">Not set</Text>}
                </HStack>
              </VStack>
            ) : selectedSummary.mutual?.relationship ? (
              <HStack gap={2} align="center" justify="between" wrap="wrap">
                <Text size="sm" weight="medium">
                  {shortName(selectedSummary.a.name)} ↔ {shortName(selectedSummary.b.name)} (Mutual)
                </Text>
                <QuietDotTag dotColor={relationshipStyle[selectedSummary.mutual.relationship].stroke} label={selectedSummary.mutual.relationship} />
              </HStack>
            ) : (
              <Text type="supporting" color="secondary" size="xsm">
                Connected through {selectedSummary.interactions.length ? `${selectedSummary.interactions.length} recorded interaction${selectedSummary.interactions.length === 1 ? '' : 's'}` : `${selectedSummary.sharedScenes} shared script scene${selectedSummary.sharedScenes === 1 ? '' : 's'}`}. Define their relationship type below.
              </Text>
            )}
          </VStack>
        </Card>

        {onCreatePoint && (
          <HStack gap={2} wrap="wrap">
            <Button
              size="sm"
              variant="primary"
              icon={<Glyph icon={Plus} size="xsm" />}
              label={selectedTurns.length > 0 ? 'Add relationship turn' : 'Set relationship'}
              onClick={() => onCreatePoint({
                kind: 'relationship',
                participants: [selectedSummary.a.id, selectedSummary.b.id],
                direction: selectedSummary.asymmetric ? 'directed' : 'mutual',
                bond: selectedSummary.bond,
                source: selectedSummary.firstSharedSource
              })}
            />
            <Button
              size="sm"
              variant="secondary"
              icon={<Glyph icon={MessageSquare} size="xsm" />}
              label="Log interaction"
              onClick={() => onCreatePoint({
                kind: 'interaction',
                participants: [selectedSummary.a.id, selectedSummary.b.id],
                source: selectedSummary.firstSharedSource
              })}
            />
          </HStack>
        )}

        {selectedTurns.length > 0 && (
          <VStack as="ol" gap={3} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {selectedTurns.map(({ point, previous }, idx) => {
              const state = point.relationship;
              const fromChar = characters.find(c => c.id === point.participants[0]);
              const toChar = characters.find(c => c.id === point.participants[1]);
              const dirLabel = point.direction === 'directed' && fromChar && toChar
                ? `${shortName(fromChar.name)} → ${shortName(toChar.name)}`
                : 'Mutual ↔';
              return <HStack as="li" key={point.id} gap={3} align="start" style={{ listStyle: 'none' }}>
                <VStack gap={1} hAlign="center" style={{ paddingTop: 'var(--spacing-1)', flex: 'none' }}>
                  {state && <StatusDot variant={statusVariantOf(state)} label={state} />}
                  {idx < selectedTurns.length - 1 && (
                    <Card
                      padding={0}
                      aria-hidden="true"
                      style={{
                        width: 'var(--spacing-0-5)',
                        height: 'var(--spacing-10)',
                        border: 'none',
                        background: 'var(--color-border-emphasized)',
                        borderRadius: 0
                      }}
                    />
                  )}
                </VStack>
                <VStack gap={1} hAlign="start" style={{ minWidth: 0, flex: 1 }}>
                  <Text type="supporting" color="secondary">
                    {code(point)}{point.direction === 'directed' ? ` · ${dirLabel}` : ''}{previous && previous !== point.relationship ? ` · from ${previous}` : ''}
                  </Text>
                  <HStack gap={1} align="center" wrap="wrap">
                    {stateTag(point)}
                    <CanonBadge id={point.id} states={states} />
                  </HStack>
                  <Text weight="semibold">{point.title}</Text>
                  {point.detail && <Text type="supporting" color="secondary">{point.detail}</Text>}
                  <HStack gap={2} align="center" wrap="wrap">
                    <SourceButton project={project} source={point.source} onOpen={onOpen} />
                    {onEdit && <Button size="sm" variant="ghost" label="Edit" onClick={() => onEdit(point)} />}
                  </HStack>
                </VStack>
              </HStack>;
            })}
          </VStack>
        )}

        <Divider />
        <VStack gap={2}>
          <Heading level={3}>Interactions between them</Heading>
          <PointRows
            rows={pairInteractions}
            project={project}
            onOpen={onOpen}
            onEdit={onEdit}
            states={states}
            compact
            empty="No recorded interactions between them in this view."
          />
          {selectedSummary.sharedScenes > 0 && <VStack gap={1}>
            <Text type="supporting" color="secondary">Both have cues in {selectedSummary.sharedScenes} scene{selectedSummary.sharedScenes === 1 ? '' : 's'}.</Text>
            <SourceButton project={project} source={selectedSummary.sharedSources[0]} onOpen={onOpen} label="First shared scene" />
            {selectedSummary.sharedScenes > 1 && <Collapsible trigger="Other shared scenes">
              <VStack gap={2}>{selectedSummary.sharedSources.slice(1).map(source =>
                <SourceButton key={source.documentId + source.blockId} project={project} source={source} onOpen={onOpen} />
              )}</VStack>
            </Collapsible>}
          </VStack>}
        </VStack>

        <HStack gap={2} wrap="wrap">
          {pairPeople.map(item => <Button
            key={item.id}
            size="sm"
            variant="ghost"
            label={`Open ${shortName(item.name)}`}
            onClick={() => dossier(item.id)}
          />)}
        </HStack>
      </VStack>
    </Card>
  ) : (
    <Card role="complementary" aria-label="Selected character" padding={5} elevation="low">
      <VStack gap={4}>
        {person ? <>
          <HStack gap={3} align="center" justify="between">
            <HStack gap={3} align="center" style={{ minWidth: 0 }}>
              <CharacterAvatar project={project} character={person} size={64} shape="rounded" decorative />
              <VStack gap={0.5} style={{ minWidth: 0 }}>
                <Heading level={2}>{person.name}</Heading>
                <Text type="supporting" color="secondary">
                  {[person.role || 'Character', person.billing, person.status && person.status !== 'Active' ? person.status : undefined].filter((value, idx, list) => Boolean(value) && list.indexOf(value) === idx).join(' · ')}
                </Text>
              </VStack>
            </HStack>
          </HStack>

          <SegmentedControl
            label="Character inspector sections"
            size="sm"
            value={inspectorTab}
            onChange={value => setInspectorTab(value as InspectorTab)}
          >
            <SegmentedControlItem value="Connections" label="Links" />
            <SegmentedControlItem value="Overview" label="Info" />
            <SegmentedControlItem value="Journey" label="Arc" />
            <SegmentedControlItem value="Scenes" label="Scenes" />
            <SegmentedControlItem value="Notes" label="Notes" />
          </SegmentedControl>

          {inspectorTab === 'Connections' && <VStack gap={3}>
            <HStack gap={2} align="center" justify="between" wrap="wrap">
              <HStack gap={1.5} align="center">
                <Glyph icon={Users} size="xsm" color="accent" />
                <Heading level={4}>Everyone {shortName(person.name)} interacts with</Heading>
              </HStack>
              {onCreatePoint && (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Glyph icon={Plus} size="xsm" />}
                  label="Add link"
                  onClick={() => onCreatePoint({ kind: 'relationship', participants: [person.id], direction: 'mutual' })}
                />
              )}
            </HStack>
            {connections.length > 0 ? (
              <VStack as="ul" gap={0} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {connections.map((conn, idx) => renderConnectionRow(conn, idx))}
              </VStack>
            ) : (
              <Text type="supporting" color="secondary">
                No relationships, interactions, or shared scenes recorded for {shortName(person.name)} in this view yet.
              </Text>
            )}
          </VStack>}

          {inspectorTab === 'Overview' && <VStack gap={4}>
            {person.motivation && <VStack gap={1}>
              <HStack gap={1.5} align="center">
                <Glyph icon={Target} size="xsm" color="accent" />
                <Heading level={4}>Current motivation</Heading>
              </HStack>
              <Text type="supporting" color="secondary">{person.motivation}</Text>
            </VStack>}

            <Divider />

            <VStack gap={2}>
              <HStack gap={1.5} align="center" justify="between">
                <HStack gap={1.5} align="center">
                  <Glyph icon={MessageSquare} size="xsm" color="accent" />
                  <Heading level={4}>Recent interactions</Heading>
                </HStack>
                {interactions.length > 0 && <Badge variant="neutral" label={String(interactions.length)} />}
              </HStack>
              {interactions.length > 0 ? <VStack as="ul" gap={0} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {interactions.slice(0, 4).map((item, idx) => {
                  const partner = item.participants.map(id => characters.find(c => c.id === id)).find(c => c && c.id !== person.id);
                  return <VStack as="li" key={item.id} gap={0} style={{ listStyle: 'none' }}>
                    {idx > 0 && <Divider />}
                    <Item
                      density="compact"
                      label={<Text weight="semibold" size="sm">{partner ? `With ${shortName(partner.name)}` : item.title}</Text>}
                      description={<VStack gap={0.5} hAlign="start">
                        <Text type="supporting" color="secondary">{item.title}</Text>
                        <SourceButton project={project} source={item.source} onOpen={onOpen} />
                      </VStack>}
                      endContent={<EpisodeChip project={project} episodeId={item.source.episodeId} source={item.source} color="blue" />}
                    />
                  </VStack>;
                })}
              </VStack> : <Text type="supporting" color="secondary">No recorded interactions in this view.</Text>}
            </VStack>

            {personEvents.length > 0 && <>
              <Divider />
              <VStack gap={2}>
                <HStack gap={1.5} align="center">
                  <Glyph icon={Flag} size="xsm" color="accent" />
                  <Heading level={4}>Pivotal events</Heading>
                </HStack>
                <VStack as="ul" gap={1.5} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {personEvents.slice(0, 4).map(item => <HStack as="li" key={item.id} gap={2} align="center" justify="between" style={{ listStyle: 'none' }}>
                    <HStack gap={2} align="center" style={{ minWidth: 0, flex: 1 }}>
                      <HStack as="span" style={{ flexShrink: 0 }}>
                        <EpisodeChip project={project} episodeId={item.source.episodeId} source={item.source} color={item.kind === 'arc' ? 'purple' : 'blue'} />
                      </HStack>
                      <Text size="sm" maxLines={1}>{item.title}</Text>
                    </HStack>
                    <Link onClick={() => onOpen(item.source)} label={`Open script for ${item.title}`}>
                      <Glyph icon={ArrowRight} size="xsm" />
                    </Link>
                  </HStack>)}
                </VStack>
              </VStack>
            </>}
          </VStack>}

          {inspectorTab === 'Journey' && <VStack gap={3}>
            <HStack gap={1.5} align="center">
              <Glyph icon={Compass} size="xsm" color="accent" />
              <Heading level={4}>Arc milestones</Heading>
            </HStack>
            <PointRows
              rows={personPoints.filter(point => point.kind === 'arc')}
              project={project}
              onOpen={onOpen}
              onEdit={onEdit}
              states={states}
              compact
              empty="No arc milestones recorded in this view."
            />
            {personStats && personStats.openQuestions > 0 && <>
              <Divider />
              <HStack gap={2} align="center">
                <Glyph icon={Flag} size="xsm" color="warning" />
                <Text type="supporting" color="secondary">{personStats.openQuestions} open story question{personStats.openQuestions === 1 ? '' : 's'} tracked.</Text>
              </HStack>
            </>}
          </VStack>}

          {inspectorTab === 'Scenes' && <VStack gap={2}>
            <HStack gap={1.5} align="center">
              <Glyph icon={Clapperboard} size="xsm" color="accent" />
              <Heading level={4}>Recorded scenes</Heading>
            </HStack>
            <PointRows
              rows={personAppearances}
              project={project}
              onOpen={onOpen}
              onEdit={onEdit}
              states={states}
              compact
              empty="No recorded scene appearances in this view."
            />
          </VStack>}

          {inspectorTab === 'Notes' && <VStack gap={3}>
            {person.conflict && <VStack gap={1}>
              <HStack gap={1.5} align="center">
                <Glyph icon={Flame} size="xsm" color="error" />
                <Heading level={4}>Core conflict</Heading>
              </HStack>
              <Text type="supporting" color="secondary">{person.conflict}</Text>
            </VStack>}
            {person.aliases.length > 0 && <VStack gap={1}>
              <Heading level={4}>Aliases</Heading>
              <HStack gap={1} wrap="wrap">
                {person.aliases.map(alias => <QuietDotTag key={alias} label={alias} />)}
              </HStack>
            </VStack>}
            {person.notes && <VStack gap={1}>
              <Heading level={4}>Writer notes</Heading>
              <Text type="supporting" color="secondary">{person.notes}</Text>
            </VStack>}
            {castLink && <Card variant="muted" padding={3}>
              <HStack gap={2} align="center">
                <Glyph icon={Users} size="xsm" color="accent" />
                <Text type="supporting" color="secondary">
                  Production cast: {castLink.artist || castLink.name}{castLink.status ? ` · ${castLink.status}` : ''}
                </Text>
              </HStack>
            </Card>}
          </VStack>}

          <Divider />
          <VStack gap={2}>
            <Button variant="primary" label="Open character dossier" icon={<Glyph icon={ArrowRight} />} onClick={() => dossier(person.id)} />
            {personStats?.latestPoint && (
              <Button
                variant="secondary"
                size="sm"
                label={`Jump to latest scene (${code(personStats.latestPoint) || 'Script'})`}
                onClick={() => onOpen(personStats.latestPoint!.source)}
              />
            )}
          </VStack>
        </> : <>
          <Heading level={2}>Characters</Heading>
          <Text type="supporting" color="secondary">No character selected.</Text>
        </>}
      </VStack>
    </Card>
  );

  return <Split main={graphPanel} side={inspectorPanel} ratio={[7, 4]} breakpoint={1080} />;
}
