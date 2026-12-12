import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Text } from '@astryxdesign/core/Text';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { VStack } from '@astryxdesign/core/VStack';
import { LocateFixed, Maximize, Minus, Pin, PinOff, Plus } from 'lucide-react';
import { memo, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { Project } from '../model';
import type { CastPairSummary } from './series-analysis';
import { RELATIONSHIPS } from './series-model';
import type { Character } from './series-model';
import { channels, collides, connector, graphBounds, labelPositions, nextNode, NODE_WIDTH, placeCast } from './relationship-layout';
import type { Channel, Placed, Position } from './relationship-layout';
import { Glyph } from './StoryControls';
import { CanonBadge, CharacterAvatar, relationshipStyle } from './StoryParts';
import type { CanonLookup } from './StoryParts';

interface Props {
  project: Project;
  people: Character[];
  person: Character;
  pairs: CastPairSummary[];
  filter: string;
  focused: boolean;
  selected: string;
  states: CanonLookup;
  select: (id: string) => void;
  inspect: (pair: string) => void;
  dossier: (id: string) => void;
}

const Portrait = memo(CharacterAvatar);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const ZERO = { x: 0, y: 0 };
type Drag = { pointerId: number; start: Position; origin: Position; node?: Placed; moved: boolean };

function lineLabel(line: Channel) {
  const { point, pair, from, to } = line;
  const count = pair.interactions.length || pair.sharedScenes;
  const noun = pair.interactions.length ? 'interaction' : 'scene';
  const title = point?.relationship ?? count + ' ' + noun + (count === 1 ? '' : 's');
  return {
    title,
    label: `${from.person.name} and ${to.person.name}: ${title}. ${point ? 'Show relationship history' : 'Show connection details'}`,
    prefix: point ? point.direction === 'directed' ? '→' : '↔' : ''
  };
}

/** Pan and zoom update a single transform. The graph is recomputed only for changes in data or placement. */
export function RelationshipCanvas({ project, people, person, pairs, filter, focused, selected, states, select, inspect, dossier }: Props) {
  const viewport = useRef<HTMLElement>(null);
  const drag = useRef<Drag | undefined>(undefined);
  const uid = useId();
  const [size, setSize] = useState({ width: 700, height: 480 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState(ZERO);
  const [pins, setPins] = useState(() => new Map<string, Position>());
  const [hover, setHover] = useState('');
  const [active, setActive] = useState('');
  const [target, setTarget] = useState('');

  useLayoutEffect(() => {
    const frame = viewport.current!;
    const resize = () => setSize({ width: frame.clientWidth, height: frame.clientHeight });
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const narrow = size.width < 480;
  const placed = useMemo(() => placeCast(people, pins, narrow), [people, pins, narrow]);
  const bounds = useMemo(() => graphBounds(placed), [placed]);
  const fit = Math.max(0.01, Math.min(size.width / bounds.width, size.height / bounds.height, 1.35));
  const scale = Math.max(0.01, fit * zoom);
  const middle = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const centre = {
    x: middle.x + clamp(pan.x, -bounds.width / 2, bounds.width / 2),
    y: middle.y + clamp(pan.y, -bounds.height / 2, bounds.height / 2)
  };
  const offset = { x: size.width / 2 - centre.x * scale, y: size.height / 2 - centre.y * scale };
  const current = active || person.id;
  const pinned = pins.has(person.id);
  const bonds = useMemo(() => new Map(pairs.map(pair =>
    [pair.a.id === person.id ? pair.b.id : pair.a.id, pair.bond])), [pairs, person.id]);
  const links = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { a, b } of pairs) {
      counts.set(a.id, (counts.get(a.id) ?? 0) + 1);
      counts.set(b.id, (counts.get(b.id) ?? 0) + 1);
    }
    return counts;
  }, [pairs]);

  // Hundreds of faint chords hide the very links the writer is inspecting.
  // In a dense cast, keep every portrait but draw only the active neighbourhood.
  const dense = pairs.length > 120;
  const lines = useMemo(() => channels(placed, dense
    ? pairs.filter(pair => pair.a.id === current || pair.b.id === current || pair.pairKey === selected)
    : pairs, filter), [placed, pairs, dense, current, selected, filter]);
  const geometry = useMemo(() => new Map(lines.map(line => [line, connector(line).path])), [lines]);
  const labels = useMemo(() => {
    const priority = (line: Channel) => line.pair.pairKey === selected ? 3 : line.pair.pairKey === hover ? 2 :
      focused || line.from.person.id === current || line.to.person.id === current ? 1 : 0;
    return labelPositions(placed, lines.filter(priority).sort((a, b) => priority(b) - priority(a)), bounds);
  }, [lines, placed, bounds, selected, hover, current, focused]);

  const recenter = ({ x, y }: Position) => setPan({ x: x - middle.x, y: y - middle.y });
  function fitView() {
    setPan(ZERO);
    setZoom(1);
  }
  function locate(node?: Position) {
    if (!node) return;
    recenter(node);
    setZoom(Math.max(zoom, 1 / fit));
  }
  function pinNode(node: Placed, next?: Position) {
    // Include hidden pins so a filter cannot leave two portraits at the same coordinates.
    if (next && (placed.some(item => item.person.id !== node.person.id && collides(item, next))
      || [...pins].some(([id, pin]) => id !== node.person.id && collides(pin, next)))) return;
    const result = new Map(pins);
    if (next) result.set(node.person.id, { x: next.x, y: next.y });
    else result.delete(node.person.id);
    setPins(result);
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    const id = (event.target as Element).closest<HTMLElement>('[data-story-node]')?.dataset.storyNode;
    const node = placed.find(item => item.person.id === id);
    drag.current = { pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY }, origin: node ?? pan, node, moved: false };
  }
  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId || !event.buttons) return;
    const dx = event.clientX - gesture.start.x;
    const dy = event.clientY - gesture.start.y;
    if (!gesture.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      gesture.moved = true;
      setHover('');
    }
    const sign = gesture.node ? 1 : -1;
    const next = { x: gesture.origin.x + sign * dx / scale, y: gesture.origin.y + sign * dy / scale };
    if (gesture.node) pinNode(gesture.node, next);
    else setPan({ x: clamp(next.x, -bounds.width / 2, bounds.width / 2), y: clamp(next.y, -bounds.height / 2, bounds.height / 2) });
  }
  function keyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.nativeEvent.isComposing) return;
    const id = (event.target as HTMLElement).dataset.storyNode;
    const node = placed.find(item => item.person.id === id);
    if (event.key === 'Home' || event.key === '0') fitView();
    else if (event.key === '+' || event.key === '=') setZoom(Math.min(zoom * 1.35, Math.max(4, 2 / fit)));
    else if (event.key === '-') setZoom(Math.max(0.6, zoom / 1.35));
    else if (event.key === 'Escape') inspect('');
    else if (node && event.key.toLowerCase() === 'p') pinNode(node, pins.has(node.person.id) ? undefined : node);
    else if (node && event.key.startsWith('Arrow')) {
      if (event.shiftKey) {
        const x = node.x + (event.key === 'ArrowRight' ? 16 : event.key === 'ArrowLeft' ? -16 : 0);
        const y = node.y + (event.key === 'ArrowDown' ? 16 : event.key === 'ArrowUp' ? -16 : 0);
        pinNode(node, { x, y });
      } else {
        const next = nextNode(placed, node, event.key);
        if (next) {
          const button = Array.from(viewport.current!.querySelectorAll<HTMLElement>('[data-story-node]'))
            .find(item => item.dataset.storyNode === next.person.id);
          button?.focus({ preventScroll: true });
        }
      }
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }
  function show(position: Position) {
    const x = offset.x + position.x * scale;
    const y = offset.y + position.y * scale;
    if (x < 85 || y < 68 || x > size.width - 85 || y > size.height - 68) recenter(position);
  }
  const currentTarget = placed.some(node => node.person.id === target) ? target : person.id;
  const compact = scale < 0.7;
  const distant = scale < 0.45;
  return <VStack gap={2}>
    <VStack ref={viewport} className="swdr-story-canvas" role="group"
      aria-label={focused ? `Relationship web for ${person.name}` : 'Relationship web for the whole cast'}
      aria-describedby={uid + '-keys'}
      onKeyDown={keyDown} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
      onPointerUp={() => { drag.current = undefined; }} onPointerCancel={() => { drag.current = undefined; }}
      onDragStart={event => event.preventDefault()}
      style={{
        position: 'relative', height: 'clamp(22rem, 51vh, 42rem)', overflow: 'clip', cursor: 'grab',
        touchAction: 'none', userSelect: 'none', borderRadius: 'var(--radius-container)',
        backgroundColor: 'var(--color-background-muted)'
      }}>
      <VStack style={{ position: 'absolute', transformOrigin: 'top left', width: '100%', height: '100%',
        transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}>
        <svg aria-hidden="true" focusable="false" style={{ position: 'absolute', overflow: 'visible', inset: 0, width: '100%', height: '100%' }}>
          <defs>
            {RELATIONSHIPS.map(state => <marker key={state} id={uid + state} viewBox="0 0 10 10"
              refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={relationshipStyle[state].stroke} />
            </marker>)}
          </defs>
          {lines.map(line => {
            const { pair, point, from, to } = line;
            const style = point?.relationship && relationshipStyle[point.relationship];
            const marker = point?.relationship ? 'url(#' + uid + point.relationship + ')' : undefined;
            const bright = hover || selected ? pair.pairKey === (hover || selected) :
              focused || from.person.id === current || to.person.id === current;
            return <g key={point?.id ?? pair.pairKey}>
              <path d={geometry.get(line)} fill="none" stroke={style?.stroke ?? 'var(--color-icon-secondary)'}
                strokeDasharray={style ? style.dash : '4 6'} strokeWidth={selected === pair.pairKey ? 3 : 1.8}
                opacity={bright ? 0.9 : 0.18}
                markerStart={point?.direction === 'directed' ? undefined : marker} markerEnd={marker} />
              <path d={geometry.get(line)} fill="none" stroke="transparent" strokeWidth="16"
                style={{ cursor: 'pointer', pointerEvents: 'stroke' }}
                onMouseEnter={() => setHover(pair.pairKey)} onMouseLeave={() => setHover('')}
                onClick={() => inspect(pair.pairKey === selected ? '' : pair.pairKey)} />
            </g>;
          })}
        </svg>
        {!distant && [...labels].map(([line, position]) => {
          const { pair, point } = line;
          const { title, label, prefix } = lineLabel(line);
          const isSelected = selected === pair.pairKey;
          const style = point?.relationship && relationshipStyle[point.relationship];
          return <HStack as="button" key={point?.id ?? pair.pairKey} gap={1} align="center" paddingInline={2} paddingBlock={1}
            aria-label={label} aria-pressed={isSelected} onClick={() => inspect(isSelected ? '' : pair.pairKey)}
            onMouseEnter={() => setHover(pair.pairKey)} onMouseLeave={() => setHover('')}
            onFocus={event => { if (event.currentTarget.matches(':focus-visible')) show(position); }}
            style={{
              position: 'absolute', left: position.x, top: position.y, transform: 'translate(-50%, -50%)',
              background: isSelected ? 'var(--color-accent-muted)' : 'var(--color-background-surface)',
              color: 'var(--color-text-primary)', border: 'none',
              outlineOffset: 'var(--spacing-0-5)', borderRadius: 'var(--radius-sm)',
              fontSize: compact ? 'var(--font-size-lg)' : 'var(--font-size-base)', fontWeight: 500, whiteSpace: 'nowrap', cursor: 'pointer'
            }}>
            {prefix && !compact && <Text color="secondary" style={{ color: style?.stroke }}>{prefix}</Text>}{title}
          </HStack>;
        })}
        {placed.map(node => {
          const { person: item, x, y } = node;
          const selectedNode = item.id === person.id;
          const centreNode = focused && selectedNode;
          const count = links.get(item.id) ?? 0;
          const label = [item.role || (focused && !selectedNode ? bonds.get(item.id) : item.billing), focused ? '' : count + ' link' + (count === 1 ? '' : 's')].filter(Boolean).join(' · ');
          const pinnedNode = pins.has(item.id);
          const name = centreNode ? 'Open dossier for ' + item.name : item.name + ' ' + label;
          return <VStack as="button" key={item.id} data-story-node={item.id} data-pinned={String(pinnedNode)}
            aria-label={name} aria-pressed={focused ? undefined : selectedNode} tabIndex={item.id === currentTarget ? 0 : -1}
            hAlign="center" gap={2} padding={0}
            onMouseEnter={() => setActive(item.id)} onMouseLeave={() => setActive('')}
            onFocus={event => {
              setTarget(item.id);
              if (event.currentTarget.matches(':focus-visible')) {
                setActive(item.id);
                if (distant) locate(node);
                else show(node);
              }
            }}
            onBlur={() => setActive('')}
            onClick={() => centreNode ? dossier(item.id) : select(item.id)}
            style={{ position: 'absolute', left: x, top: y - 18, transform: 'translate(-50%, -50%)',
              background: 'transparent', border: 'none', cursor: 'pointer', outlineOffset: 'var(--spacing-1)' }}>
            <Portrait project={project} character={item} size={distant ? 100 : selectedNode ? 84 : 72} decorative highlighted={selectedNode} />
            {pinnedNode && <HStack padding={1} aria-hidden="true" style={{
              position: 'absolute', top: 0, right: 0, background: 'var(--color-background-surface)', borderRadius: 'var(--radius-full)'
            }}><Glyph icon={Pin} color="accent" size="xsm" /></HStack>}
            {!distant && <VStack hAlign="center" paddingInline={1} maxWidth={NODE_WIDTH - 4}
              style={{ position: 'absolute', top: 'calc(100% + var(--spacing-2))',
                background: 'var(--color-background-muted)', borderRadius: 'var(--radius-sm)' }}>
              <Text size={compact ? 'xl' : 'base'} weight="semibold" maxLines={1}>{compact ? item.name.split(' ')[0] : item.name}</Text>
              {!compact && label && <Text type="supporting" size="sm" color="secondary" maxLines={1}>{label}</Text>}
              <CanonBadge id={item.id} states={states} />
            </VStack>}
          </VStack>;
        })}
      </VStack>
    </VStack>
    <HStack gap={1} justify="between" align="center" wrap="wrap">
      <HStack gap={1} align="center">
        <IconButton label="Zoom out" tooltip="Zoom out (−)" icon={<Glyph icon={Minus} />} size="sm" variant="ghost"
          isDisabled={zoom <= 0.6} onClick={() => setZoom(Math.max(0.6, zoom / 1.35))} />
        <Text type="supporting" color="secondary" style={{ fontVariantNumeric: 'tabular-nums', minWidth: '4ch', textAlign: 'center' }}>
          {Math.round(zoom * 100)}%
        </Text>
        <IconButton label="Zoom in" tooltip="Zoom in (+)" icon={<Glyph icon={Plus} />} size="sm" variant="ghost"
          isDisabled={zoom >= Math.max(4, 2 / fit)} onClick={() => setZoom(Math.min(zoom * 1.35, Math.max(4, 2 / fit)))} />
        <IconButton label="Fit to view" tooltip="Fit to view (Home)" icon={<Glyph icon={Maximize} />} size="sm" variant="ghost" onClick={fitView} />
        <IconButton label="Centre selected character" tooltip={'Centre ' + person.name} icon={<Glyph icon={LocateFixed} />} size="sm" variant="ghost"
          onClick={() => locate(placed.find(node => node.person.id === person.id))} />
        <ToggleButton label="Pin selected character" isIconOnly tooltip="Pin selected character (P)" size="sm"
          icon={<Glyph icon={pinned ? PinOff : Pin} />} isPressed={pinned} onPressedChange={() => {
            const node = placed.find(item => item.person.id === person.id);
            if (node) pinNode(node, pinned ? undefined : node);
          }} />
      </HStack>
      <VStack as="button" aria-label="Relationship minimap" padding={0}
        onClick={event => {
          if (!event.detail) { fitView(); return; }
          const box = event.currentTarget.getBoundingClientRect();
          locate({ x: bounds.x + (event.clientX - box.left) * bounds.width / box.width,
            y: bounds.y + (event.clientY - box.top) * bounds.height / box.height });
        }}
        style={{ width: '5rem', height: '2.75rem', background: 'var(--color-background-muted)', border: 'none',
          borderRadius: 'var(--radius-sm)', cursor: 'crosshair' }}>
        <svg aria-hidden="true" viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`} width="100%" height="100%" preserveAspectRatio="none">
          {placed.map(node => <circle key={node.person.id} cx={node.x} cy={node.y} r={22}
            fill={node.person.id === person.id ? 'var(--color-accent)' : 'var(--color-icon-secondary)'} />)}
          <rect x={centre.x - size.width / scale / 2} y={centre.y - size.height / scale / 2}
            width={size.width / scale} height={size.height / scale} fill="var(--color-accent-muted)" fillOpacity=".45"
            stroke="var(--color-accent)" vectorEffect="non-scaling-stroke" />
        </svg>
      </VStack>
    </HStack>
    <Text id={uid + '-keys'} type="supporting" color="secondary">
      Drag the map to pan or a portrait to pin it. Use arrow keys to move between characters and P to pin or release.
      {dense && ' Select a portrait to see its links. List shows every pair.'}
    </Text>
  </VStack>;
}
