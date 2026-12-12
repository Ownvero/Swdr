import type { CastPairSummary } from './series-analysis';
import type { Character, StoryPoint } from './series-model';

export interface Position { x: number; y: number }
export interface Placed extends Position { person: Character }
export interface Bounds extends Position { width: number; height: number }
export interface Channel {
  pair: CastPairSummary;
  point?: StoryPoint;
  from: Placed;
  to: Placed;
  curve: number;
}

export const NODE_WIDTH = 168;
export const NODE_HEIGHT = 136;
export const LABEL_WIDTH = 108;
export const LABEL_HEIGHT = 32;
const STEP_X = 272;
const STEP_Y = 176;

export function collides(a: Position, b: Position) {
  return Math.abs(a.x - b.x) < NODE_WIDTH && Math.abs(a.y - b.y) < NODE_HEIGHT;
}

// A consistent centre and expanding rectangular rings leave room for two-line captions.
// Every seat exists independently of the current edge filter or number of characters.
function* seats(narrow: boolean): Generator<Position, never> {
  const xStep = narrow ? 188 : STEP_X;
  const yStep = narrow ? 248 : STEP_Y;
  yield { x: 0, y: 0 };
  for (let ring = 1; ; ring++) {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
      yield { x: x * ring * xStep, y: y * ring * yStep };
    }
    for (let k = 1; k < ring; k++) {
      for (const x of [-1, 1]) for (const y of [-1, 1]) {
        yield { x: x * ring * xStep, y: y * k * yStep };
        yield { x: x * k * xStep, y: y * ring * yStep };
      }
    }
  }
}

export function placeCast(people: Character[], pins: ReadonlyMap<string, Position>, narrow = false): Placed[] {
  const reserved = people.flatMap(person => {
    const position = pins.get(person.id);
    return position ? [position] : [];
  });
  const nextSeat = seats(narrow);
  return people.map(person => {
    const pinned = pins.get(person.id);
    if (pinned) return { person, ...pinned };
    let seat = nextSeat.next().value;
    while (reserved.some(other => collides(seat, other))) seat = nextSeat.next().value;
    return { person, ...seat };
  });
}

export function graphBounds(nodes: Placed[]): Bounds {
  let left = 0, right = 0, top = 0, bottom = 0;
  for (const { x, y } of nodes) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { x: left - 100, y: top - 80, width: right - left + 200, height: bottom - top + 160 };
}

export function nextNode(nodes: Placed[], current: Placed, direction: string): Placed | undefined {
  let best: Placed | undefined;
  let distance = Infinity;
  const dx = direction === 'ArrowRight' ? 1 : direction === 'ArrowLeft' ? -1 : 0;
  const dy = direction === 'ArrowDown' ? 1 : direction === 'ArrowUp' ? -1 : 0;
  for (const node of nodes) {
    const x = node.x - current.x;
    const y = node.y - current.y;
    const forward = x * dx + y * dy;
    if (forward <= 0) continue;
    const cost = forward + 2 * Math.abs(x * dy - y * dx);
    if (cost < distance) {
      best = node;
      distance = cost;
    }
  }
  return best;
}

export function matchingTurns(pair: CastPairSummary, filter: string): StoryPoint[] {
  const points = [pair.mutual, pair.aToB, pair.bToA].filter((turn): turn is StoryPoint => Boolean(turn));
  return points.filter(turn => !filter || turn.relationship === filter || 'bond:' + (turn.bond || pair.bond) === filter);
}

/** Directed states and the mutual agreement are independent channels. */
export function channels(nodes: Placed[], pairs: CastPairSummary[], filter: string) {
  const at = new Map(nodes.map(node => [node.person.id, node]));
  const lines: Channel[] = [];
  for (const pair of pairs) {
    const a = at.get(pair.a.id);
    const b = at.get(pair.b.id);
    if (!a || !b) continue;
    const turns = matchingTurns(pair, filter);
    if (!turns.length && !filter) lines.push({ pair, from: a, to: b, curve: 0 });
    for (const point of turns) {
      const directed = point.direction === 'directed';
      const reverse = directed && point.participants[0] === pair.b.id;
      lines.push({ pair, point, from: reverse ? b : a, to: reverse ? a : b, curve: directed && turns.length > 1 ? 92 : 0 });
    }
  }
  return lines;
}

/** Trim a quadratic curve at the portrait edges, including when two directions are shown. */
export function connector({ from, to, curve }: Channel) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const cx = (from.x + to.x) / 2 - dy * curve / length;
  const cy = (from.y + to.y) / 2 + dx * curve / length - 18;
  function endpoint(node: Placed) {
    const x = cx - node.x;
    const y = cy - node.y + 18;
    const margin = 47 / (Math.hypot(x, y) || 1);
    return { x: node.x + x * margin, y: node.y - 18 + y * margin };
  }
  const start = endpoint(from);
  const end = endpoint(to);
  return {
    path: `M${start.x} ${start.y} Q${cx} ${cy} ${end.x} ${end.y}`,
    at: (t: number) => ({
      x: (1 - t) ** 2 * start.x + 2 * (1 - t) * t * cx + t ** 2 * end.x,
      y: (1 - t) ** 2 * start.y + 2 * (1 - t) * t * cy + t ** 2 * end.y
    })
  };
}

/** Prefer the selected pair. Defer crowded labels to the list instead of covering a name or a face. */
export function labelPositions(nodes: Placed[], ordered: Channel[], bounds: Bounds) {
  const labels = new Map<Channel, Position>();
  for (const line of ordered) {
    const curve = connector(line);
    for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.25, 0.75, 0.15, 0.85]) {
      const { x, y } = curve.at(t);
      if (x < bounds.x + LABEL_WIDTH / 2 || x > bounds.x + bounds.width - LABEL_WIDTH / 2 ||
        y < bounds.y + LABEL_HEIGHT / 2 || y > bounds.y + bounds.height - LABEL_HEIGHT / 2) continue;
      if (nodes.some(node => Math.abs(node.x - x) < 104 && Math.abs(node.y - 18 - y) < 60
        || Math.abs(node.x - x) < 142 && Math.abs(node.y + 38 - y) < 42)) continue;
      if ([...labels.values()].some(label => Math.abs(label.x - x) < LABEL_WIDTH && Math.abs(label.y - y) < LABEL_HEIGHT)) continue;
      labels.set(line, { x, y });
      break;
    }
  }
  return labels;
}
