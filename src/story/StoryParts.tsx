import { CharacterAvatar } from './Portrait';
export { CharacterAvatar } from './Portrait';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { HStack } from '@astryxdesign/core/HStack';
import { Item } from '@astryxdesign/core/Item';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import type { Project, WorkspaceViewProps } from '../model';
import type { CanonState } from './series-analysis';
import type { Character, KnowledgeState, RelationshipState, StoryKind, StoryPoint } from './series-model';
import { episodeCode, orderedEpisodes } from './source';
import { storyStructure } from './story-profile';
import { SourceButton } from './StoryControls';

export const typeLabels: Record<StoryKind, string> = {
  event: 'Event',
  appearance: 'Appearance',
  interaction: 'Interaction',
  relationship: 'Relationship state',
  knowledge: 'Knowledge',
  arc: 'Arc milestone'
};

export type TokenColor = 'default' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'cyan' | 'blue' | 'purple' | 'pink' | 'gray';

/** Stroke token, dash pattern and Astryx Token colour so every relationship type reads distinctly in light and dark mode. */
export const relationshipStyle: Record<RelationshipState, {
  stroke: string;
  dash?: string;
  width: number;
  tokenColor: TokenColor;
  tint: string;
  ink: string;
}> = {
  Trust: {
    stroke: 'var(--color-accent)',
    width: 2.5,
    tokenColor: 'blue',
    tint: 'var(--color-accent-muted)',
    ink: 'var(--color-text-accent)'
  },
  Alliance: {
    stroke: 'var(--color-success)',
    width: 3,
    tokenColor: 'green',
    tint: 'var(--color-success-muted)',
    ink: 'var(--color-text-success)'
  },
  Romance: {
    stroke: 'var(--color-icon-pink)',
    width: 2.4,
    dash: '10 4 2 4',
    tokenColor: 'pink',
    tint: 'var(--color-background-pink)',
    ink: 'var(--color-text-pink)'
  },
  Conflict: {
    stroke: 'var(--color-error)',
    width: 2.8,
    tokenColor: 'red',
    tint: 'var(--color-error-muted)',
    ink: 'var(--color-text-error)'
  },
  Betrayal: {
    stroke: 'var(--color-text-error)',
    width: 2.8,
    dash: '8 5',
    tokenColor: 'red',
    tint: 'var(--color-error-muted)',
    ink: 'var(--color-text-error)'
  },
  Pressure: {
    stroke: 'var(--color-warning)',
    width: 2.4,
    dash: '4 4',
    tokenColor: 'orange',
    tint: 'var(--color-warning-muted)',
    ink: 'var(--color-text-warning)'
  },
  Distance: {
    stroke: 'var(--color-icon-secondary)',
    width: 2.2,
    dash: '2 6',
    tokenColor: 'gray',
    tint: 'var(--color-background-muted)',
    ink: 'var(--color-text-secondary)'
  }
};

export const knowledgeTokenColor: Record<KnowledgeState, TokenColor> = {
  Confirmed: 'green',
  Unresolved: 'yellow',
  Believes: 'purple', Suspects: 'yellow', Unaware: 'blue',
  Refuted: 'red'
};

export const kindTokenColor: Record<StoryKind, TokenColor> = {
  event: 'blue',
  appearance: 'gray',
  interaction: 'teal',
  relationship: 'cyan',
  knowledge: 'yellow',
  arc: 'purple'
};

export type CanonLookup = Map<string, CanonState> | undefined;

/** Marks records that belong to the working draft or have changed since the latest approved canon. */
export function CanonBadge({ id, states }: { id: string; states: CanonLookup }) {
  const state = states?.get(id);
  if (!state || state === 'approved') return null;
  return <QuietDotTag
    dotColor={state === 'draft' ? 'var(--color-warning)' : 'var(--color-accent)'}
    label={state === 'draft' ? 'Draft · not in canon' : 'Changed since canon'}
  />;
}

export interface PointPrefill {
  kind: StoryKind;
  participants?: string[];
  direction?: import('./series-model').RelationshipDirection;
  bond?: string;
  relationship?: RelationshipState;
  source?: import('../model').SourceRef;
  title?: string;
}

export const knowledgeDotColor: Record<KnowledgeState, string> = {
  Confirmed: 'var(--color-success)',
  Unresolved: 'var(--color-warning)',
  Believes: 'var(--color-accent)', Suspects: 'var(--color-warning)', Unaware: 'var(--color-info)',
  Refuted: 'var(--color-error)'
};

/** Quiet editorial tag: hairline border, neutral surface, and a single 6px semantic dot instead of rainbow pastel pills. */
export function QuietDotTag({ label, dotColor, mono = false }: {
  label: string;
  dotColor?: string;
  mono?: boolean;
}) {
  return <HStack
    as="span"
    gap={1.5}
    align="center"
    style={{
      display: 'inline-flex',
      padding: '2px 8px',
      borderRadius: 'var(--radius-sm)',
      border: '1px solid var(--color-border)',
      background: 'var(--color-background-surface)',
      color: 'var(--color-text-primary)',
      fontSize: 'var(--font-size-xs)',
      fontWeight: 500,
      lineHeight: 1.35,
      fontFamily: mono ? 'var(--font-family-mono, ui-monospace, SFMono-Regular, monospace)' : undefined,
      fontVariantNumeric: 'tabular-nums',
      whiteSpace: 'nowrap'
    }}
  >
    {dotColor && <svg width="6" height="6" viewBox="0 0 6 6" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="3" cy="3" r="3" fill={dotColor} />
    </svg>}
    {label}
  </HStack>;
}

/** Semantic tag for a story point's knowledge state, relationship state (with optional bond/direction), or record kind. */
export function stateTag(point: StoryPoint, showKind = false) {
  if (point.knowledge) {
    return <QuietDotTag label={point.knowledge} dotColor={knowledgeDotColor[point.knowledge]} />;
  }
  if (point.relationship) {
    const dirSymbol = point.direction === 'directed' ? '→ ' : '↔ ';
    const label = point.bond ? `${dirSymbol}${point.relationship} · ${point.bond}` : `${dirSymbol}${point.relationship}`;
    return <QuietDotTag label={label} dotColor={relationshipStyle[point.relationship].stroke} />;
  }
  if (showKind) return <QuietDotTag label={typeLabels[point.kind]} />;
  return null;
}

/** Compact monospace narrative unit chip (e.g. S1E04 for series, Act I · Sc 4 for film, I.2 for stage play). */
export function EpisodeChip({ project, episodeId, source }: {
  project: Project;
  episodeId?: string;
  source?: import('../model').SourceRef;
  color?: TokenColor;
}) {
  const episode = episodeId ? orderedEpisodes(project).find(item => item.id === episodeId) : undefined;
  const label = episode
    ? episodeCode(episode)
    : source
      ? storyStructure(project, source.documentId).unitCodeOfSource(source)
      : 'Script';
  return <QuietDotTag label={label} mono />;
}

/** Dense structured list of story records using Astryx Item rows and Dividers (never card-wrapped lists). */
export function PointRows({ rows, project, onOpen, onEdit, empty, showKind = false, states, people, flags, compact = false }: {
  rows: StoryPoint[];
  project: Project;
  onOpen: WorkspaceViewProps['onOpenSource'];
  onEdit?: (point: StoryPoint) => void;
  empty: string;
  showKind?: boolean;
  states?: CanonLookup;
  people?: Character[];
  flags?: Map<string, string>;
  compact?: boolean;
}) {
  if (!rows.length) return <Text type="supporting" color="secondary">{empty}</Text>;
  return <VStack as="ul" gap={0} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
    {rows.map((point, index) => {
      const matched = people
        ? point.participants.map(id => people.find(person => person.id === id)).filter((item): item is Character => Boolean(item))
        : [];
      const names = matched.map(person => person.name);
      const summary = [names.join(' · '), point.detail, [point.storyline, point.marker, point.timing, point.storyDate].filter(Boolean).join(' · '),
        point.factType && `${point.factType} · ${point.subject} — ${point.value}`].filter(Boolean).join(' — ');
      const tag = stateTag(point, showKind);
      const flag = flags?.get(point.id);
      const hasCanonBadge = Boolean(states?.get(point.id) && states.get(point.id) !== 'approved');
      return <VStack as="li" key={point.id} gap={0} style={{ listStyle: 'none' }}>
        {index > 0 && <Divider />}
        <Item
          density={compact ? 'compact' : 'balanced'}
          startContent={!compact && matched.length > 0 ? <HStack gap={0.5} align="center">
            {matched.slice(0, 2).map(person => <CharacterAvatar key={person.id} project={project} character={person} size={24} decorative />)}
          </HStack> : undefined}
          label={<VStack gap={1} hAlign="start">
            {(tag || flag || hasCanonBadge) && <HStack gap={1} align="center" wrap="wrap">
              {tag}
              {flag && <QuietDotTag dotColor="var(--color-warning)" label={flag} />}
              <CanonBadge id={point.id} states={states} />
            </HStack>}
            <Text weight="semibold">{point.title}</Text>
          </VStack>}
          description={summary ? <Text type="supporting" color="secondary">{summary}</Text> : undefined}
          endContent={<HStack gap={2} align="center" wrap="wrap">
            <SourceButton project={project} source={point.source} onOpen={onOpen} />
            {onEdit && <Button size="sm" variant="ghost" label="Edit" onClick={() => onEdit(point)} />}
          </HStack>}
        />
      </VStack>;
    })}
  </VStack>;
}
