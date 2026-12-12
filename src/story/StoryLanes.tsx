import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { sourceDocument } from './source';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { ZoomIn, ZoomOut } from 'lucide-react';
import type { Project, SourceRef, WorkspaceViewProps } from '../model';
import { sourceFor, sceneList } from '../model';
import { storylineColor } from '../writing/beat-plan';
import { sortStory, storyEvidenceInScope, type StoryState, type StoryPoint } from './series-model';
import { type StoryStructure } from './story-profile';
import { Choice, Glyph, SourceButton } from './StoryControls';
import { storyWarnings } from './record-review';

interface Props {
  project: Project;
  structure: StoryStructure;
  data: StoryState;
  onOpen: WorkspaceViewProps['onOpenSource'];
  onEdit?: (record: StoryPoint) => void;
}

interface Entry {
  label: string;
  lane: string;
  source: SourceRef;
  record?: StoryPoint;
  note?: string;
}

type Scale = 'group' | 'unit' | 'scene' | 'event';

/** Outline beats have draft status only. Do not mix them with the approved record or use their notes in audience view. */
function entriesFor({ project, data, structure }: Props, order: 'story' | 'reveal', draftBeats: boolean) {
  const names = new Map(data.characters.map(person => [person.id, person.name]));
  const entries: Entry[] = [];
  for (const record of sortStory(project, data.points, order)) {
    const {kind, storyline, source} = record;
    const lane = storyline || (kind === 'event' ? 'Main plot' : kind === 'knowledge' ? 'Questions and answers'
      : kind === 'arc' ? (names.get(record.participants[0]) || 'Character arc') : undefined);
    if (!lane) continue;
    const note = [record.marker, record.timing, record.storyDate].filter(Boolean).join(' · ');
    entries.push({lane, source, label:record.title, note, record});
  }
  if (draftBeats && !data.scope?.asOfId && order === 'reveal') {
    const visible = storyEvidenceInScope(project, data.scope ?? {});
    for (const document of project.documents) {
      if (!document.beats.some(beat => beat.storyline && beat.sceneId)) continue;
      const scenes = new Map(sceneList(document).map(scene => [scene.id,scene]));
      for (const beat of document.beats) {
        const scene = beat.sceneId && scenes.get(beat.sceneId);
        if (!beat.storyline || !scene) continue;
        const source = sourceFor(project, document, {sceneId:scene.id, blockId:scene.blockId});
        if (visible(source)) entries.push({lane: beat.storyline, source, label:beat.title, note:'Outline beat'});
      }
    }
    entries.sort((a,b) => structure.unitIndexOfSource(a.source) - structure.unitIndexOfSource(b.source));
  }
  return entries;
}

export function StoryLanes(props: Props & {order: 'story' | 'reveal'; draftBeats?: boolean}) {
  const { data, project, structure, onOpen, onEdit, order, draftBeats } = props;
  const [scale, setScale] = useState<Scale>(order === 'story' ? 'event' : 'unit');
  const [zoom, setZoom] = useState(1);
  const [selection, setSelection] = useState<[string, string]>();
  const [offset, setOffset] = useState(0);
  const entries = useMemo(() => entriesFor({ project, structure, data, onOpen }, order, !!draftBeats), [data, project, structure, order, draftBeats, onOpen]);
  const {columns, lanes} = useMemo(() => {
    const columns = new Map<string,string>();
    const lanes = new Map<string,Map<string,Entry[]>>();
    for (const [index, item] of entries.entries()) {
      const unit = structure.unitOfSource(item.source);
      let group = unit?.id ?? item.source.documentId;
      let title = unit?.code ?? 'Script';
      if (order === 'story' || scale === 'event') {
        group = order === 'story' ? String(item.record?.storyOrder) : String(index);
        title = order === 'story' ? 'Time ' + group : title + ' · ' + (index+1);
      } else if (scale === 'scene') {
        group += '/' + item.source.sceneId;
        const scene = sourceDocument(project, item.source)?.blocks.find(block => block.sceneId === item.source.sceneId);
        title = [title, scene?.text || 'Retained scene'].join(' · ');
      } else if (scale === 'group' && unit) {
        group = String(unit.groupNumber);
        title = structure.groups.find(item => item.number === unit.groupNumber)?.label ?? title;
      }
      if (!columns.has(group)) columns.set(group, title);
      if (!lanes.has(item.lane)) lanes.set(item.lane,new Map());
      const lane = lanes.get(item.lane)!;
      if (!lane.has(group)) lane.set(group, []);
      lane.get(group)!.push(item);
    }
    return {columns:Array.from(columns),lanes:Array.from(lanes)};
  }, [entries, scale, structure, project, order]);
  const pageSize = 36;
  const start = offset >= columns.length ? 0 : offset;
  const visible = columns.slice(start, start + pageSize);
  const selected = selection && visible.some(([id]) => id === selection[1])
    ? lanes.find(([name]) => name === selection[0])?.[1].get(selection[1]) ?? [] : [];
  if (!entries.length) return null;
  return <VStack as="section" aria-label="Storyline lanes" gap={3}>
    <HStack align="center" justify="between" gap={3} wrap="wrap">
      <Heading level={2}>Story threads</Heading>
      <HStack gap={2} align="center" wrap="wrap">
        {columns.length > pageSize && <>
          <Button label="Earlier" size="sm" isDisabled={!start} onClick={() => setOffset(start-pageSize)} />
          <Text type="supporting">{start + 1}–{start + visible.length} of {columns.length}</Text>
          <Button label="Later" size="sm" isDisabled={start+pageSize>=columns.length} onClick={() => setOffset(start+pageSize)} />
        </>}
        {order === 'reveal' && <Choice label="Timeline scale" isLabelHidden size="sm" width={142} value={scale}
          onChange={value => { setScale(value as Scale); setSelection(undefined); setOffset(0); }}
          options={[{value:'group',label:structure.terms.groupLabel},{value:'unit',label:structure.bucketed?'Sequence':structure.mode==='episodic'?'Episode':'Story unit'},
            {value:'scene',label:'Scene'},{value:'event',label:'Event'}]} />}
        <IconButton label="Zoom out timeline" icon={<Glyph icon={ZoomOut} />} size="sm" isDisabled={zoom<=0} onClick={() => setZoom(zoom-1)}/>
        <IconButton label="Zoom in timeline" icon={<Glyph icon={ZoomIn} />} size="sm" isDisabled={zoom>=3} onClick={() => setZoom(zoom+1)}/>
      </HStack>
    </HStack>
    <section className="story-lanes" aria-label="Thread activity" tabIndex={0}>
      <table>
        <thead><tr><th scope="col">Storyline</th>{visible.map(([id,title]) => <th key={id} scope="col" title={title}
          style={{ minWidth: (4+zoom*3)+'rem', maxWidth: (5+zoom*3)+'rem' }}>{title}</th>)}</tr></thead>
        <tbody>{lanes.map(([name,cells]) => <tr key={name}>
          <th scope="row" style={{borderInlineStartColor:storylineColor(name)}}>{name}</th>
          {visible.map(([id,title]) => {
            const cell = cells.get(id);
            if (!cell) return <td key={id}/>;
            const pressed = selection?.[0] === name && selection[1] === id;
            return <td key={id}><button type="button" aria-pressed={pressed} title={cell.map(item => item.label).join('\n')}
              aria-label={`${name} · ${title} · ${cell.length} entries`}
              style={{maxWidth:(4+zoom*3)+'rem',background:`color-mix(in srgb, ${storylineColor(name)} ${Math.min(12+cell.length*6,36)}%, var(--color-background-surface))`}}
              onClick={() => setSelection(pressed ? undefined : [name,id])}>
              {zoom===0 ? cell.length : cell[0].label + (cell.length>1 ? ` (+${cell.length-1})` : '')}
            </button></td>;
          })}
        </tr>)}</tbody>
      </table>
    </section>
    {selected.length ? <VStack className="thread-detail" gap={2}>
      {selected.map(({source, note, record, label}, i) => <HStack key={i} gap={3} align="center" wrap="wrap">
        <Text weight="semibold">{label}</Text>{note && <Text color="secondary">{note}</Text>}
        <SourceButton project={project} source={source} onOpen={onOpen} />
        {onEdit && record && <Button size="sm" label="Edit record" onClick={() => onEdit(record)} />}
      </HStack>)}
    </VStack> : <Text type="supporting" color="secondary">{order === 'story' ? 'Events in the same column share a story time.' : 'Columns follow the order of disclosure.'} Select a beat to see the source.</Text>}
  </VStack>;
}

export function ReviewPrompts({ project, data, onOpen, onEdit }: Props) {
  const prompts = storyWarnings(data.points);
  if (!prompts.length) return null;
  return <VStack as="section" aria-label="Story questions to review" gap={3}>
    <Heading level={2}>Check the sequence</Heading>
    {prompts.map(({kind, title, evidence, action}) => <VStack className="evidence-line" key={kind+evidence.map(p=>p.id).join('-')} gap={2}>
      <Text weight="semibold">{kind === 'date' || kind === 'cycle' || kind === 'age' ? 'Possible conflict' : 'Open thread'} · {title}</Text>
      <Text color="secondary">{action}</Text>
      <HStack gap={3} align="center" wrap="wrap">
        {evidence.map(item => <SourceButton key={item.id} project={project} source={item.source} onOpen={onOpen}/>)}
        {onEdit && <Button label="Review record" size="sm" onClick={() => onEdit(evidence.at(-1)!)} />}
      </HStack>
    </VStack>)}
  </VStack>;
}
