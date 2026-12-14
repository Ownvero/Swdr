import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Item } from '@astryxdesign/core/Item';
import { Link } from '@astryxdesign/core/Link';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { LayoutGrid, List, Network } from 'lucide-react';
import { useState } from 'react';
import type { Project } from '../model';
import { castingLabel, castingStatuses, credits } from './casting';
import { Choice, Empty, Glyph } from './StoryControls';
import { CanonBadge, CharacterAvatar } from './StoryParts';
import type { CanonLookup } from './StoryParts';
import type { StoryState } from './series-model';
import type { StoryStructure } from './story-profile';

export function CharacterLibrary({ advanced, project, data, structure, connections, canon, open, focus }: {
  advanced: boolean;
  project: Project;
  data: StoryState;
  structure: StoryStructure;
  connections: ReadonlyMap<string, number>;
  canon: CanonLookup;
  open: (id: string) => void;
  focus: (id: string) => void;
}) {
  const compact = useMediaQuery('(max-width: 35rem)');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState('First appearance');
  const [layout, setLayout] = useState('grid');
  const audience = Boolean(data.scope?.asOfId);
  const showCasting = advanced && !audience && data.characters.some(item => item.casting?.assignments.length);
  const counts = new Map<string, number>();
  for (const point of data.points) {
    for (const id of point.participants) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const needle = search.trim().toLocaleLowerCase('en-GB');
  const filtered = data.characters.filter(person => {
    const cast = advanced ? credits(person) : [];
    if (filter && filter !== person.billing && !(audience ? false : filter === 'Uncast'
      ? !cast.some(item => item.status !== 'Former')
      : cast.some(item => item.status === filter))) return false;
    return !needle || [person.name, person.role, person.billing, person.motivation, ...person.aliases,
      ...cast.map(item => item.performer.name)].some(value => value?.toLocaleLowerCase('en-GB').includes(needle));
  }).sort((a, b) => {
    if (sort === 'Most records') return (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0);
    if (sort === 'Most links') return (connections.get(b.id) ?? 0) - (connections.get(a.id) ?? 0);
    if (sort === 'Name') return a.name.localeCompare(b.name);
    return structure.unitIndexOfSource(a.source) - structure.unitIndexOfSource(b.source);
  });
  const filters = [...new Set(data.characters.flatMap(item => item.billing ? [item.billing] : [])),
    ...(!advanced || audience ? [] : ['Uncast', ...castingStatuses])];
  const focusButton = (id: string, name: string) => advanced && <IconButton label={'Focus on ' + name + ' in Relationships'}
    icon={<Glyph icon={Network} />} onClick={() => focus(id)} size="sm" variant="ghost" />;
  return <VStack as="section" aria-label="Character library" gap={4}>
    <HStack align="center" justify="between" wrap="wrap" gap={3}>
      <Heading level={2}>{filtered.length} {filtered.length === 1 ? 'character' : 'characters'}</Heading>
      <HStack align="center" justify="end" wrap="wrap" gap={2} style={{ flex: '1 1 42rem', minWidth: 0 }}>
        <TextInput label="Search characters" isLabelHidden type="search" size="sm" width="min(14rem,100%)"
          placeholder={!advanced || audience ? 'Search characters' : 'Character, alias or performer'} hasClear value={search} onChange={setSearch} />
        <Choice label="Filter cast" isLabelHidden size="sm" width="9rem" value={filter} onChange={setFilter}
          options={[{ value: '', label: 'All characters' }, ...filters.map(value => ({ value, label: value }))]} />
        <Choice label="Sort characters" isLabelHidden size="sm" width="11rem" value={sort} onChange={setSort}
          options={['First appearance', 'Name', ...(advanced ? ['Most links'] : []), 'Most records'].map(value => ({ value, label: value }))} />
        <SegmentedControl label="Character layout" size="sm" value={layout} onChange={setLayout}>
          <SegmentedControlItem value="grid" label="Grid" icon={<Glyph icon={LayoutGrid} size="xsm" />} />
          <SegmentedControlItem value="list" label="List" icon={<Glyph icon={List} size="xsm" />} />
        </SegmentedControl>
      </HStack>
    </HStack>
    {audience && <Text size="sm" color="secondary">Casting, uploads and writer notes are hidden in audience mode.</Text>}
    {filtered.length ? <Grid columns={layout === 'list' ? 1 : { minWidth: compact ? 138 : 196, repeat: 'fill' }} gap={layout === 'list' ? 0 : compact ? 3 : 5}>
      {filtered.map((person, index) => {
        const intro = structure.unitCodeOfSource(person.source);
        const count = counts.get(person.id) ?? 0;
        const links = connections.get(person.id) ?? 0;
        const credit = showCasting ? castingLabel(person) : '';
        const meta = [person.role, person.billing, person.status !== 'Active' && person.status].filter(Boolean).join(' · ');
        const facts = [intro, count + (count === 1 ? ' record' : ' records'), ...(advanced ? [links + (links === 1 ? ' link' : ' links')] : [])].join(' · ');
        const title = <Link onClick={() => open(person.id)}><Text weight="semibold">{person.name}</Text></Link>;
        return layout === 'list' ? <VStack key={person.id} gap={0}>
          {index > 0 && <Divider />}
          <Item density="compact" startContent={<CharacterAvatar project={project} character={person} size={48} shape="rounded" decorative />}
            label={<HStack gap={2} align="center" wrap="wrap">{title}<Text size="sm" color="secondary">{meta}</Text></HStack>}
            description={[credit, facts].filter(Boolean).join(' · ')}
            endContent={<HStack gap={2} align="center">
              {focusButton(person.id, person.name)}
              <Button size="sm" label={advanced ? "Open dossier" : "Open profile"} onClick={() => open(person.id)} />
            </HStack>} />
        </VStack> : <VStack as="article" aria-label={person.name} key={person.id} gap={2} style={{overflowWrap:'anywhere'}}>
          <button type="button" aria-label={'Open ' + person.name + (advanced ? ' dossier' : ' profile')} onClick={() => open(person.id)}
            style={{ background: 'none', cursor: 'pointer', width: '100%', padding: 0, border: 0, lineHeight: 0, borderRadius: 'var(--radius-container)' }}>
            <CharacterAvatar project={project} character={person} size="fill" shape="rounded" decorative />
          </button>
          <VStack gap={1} hAlign="start">
            <HStack align="center" justify="between" width="100%" gap={1}>
              {title}
              {focusButton(person.id, person.name)}
            </HStack>
            {meta && <Text type="supporting" size="sm" maxLines={2}>{meta}</Text>}
            {credit && <Text size="sm" color="secondary">{credit}</Text>}
            <Text type="supporting" color="secondary" size="xsm">{facts}</Text>
            <CanonBadge id={person.id} states={canon} />
          </VStack>
        </VStack>;
      })}
    </Grid> : <Empty title={data.characters.length ? 'No matching characters' : 'No characters in this view'}
      description={data.characters.length ? 'Try another name or change the filter.' : 'Scan your script or add a character in the working draft.'} />}
  </VStack>;
}
