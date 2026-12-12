import type { StoryPoint } from './series-model';

export const TIMINGS = ['Flashback', 'Flashforward', 'Parallel', 'Time jump', 'Uncertain', 'Alternative chronology'] as const;
export const MARKERS = ['Setup', 'Foreshadowing', 'Turning point', 'Decision', 'Consequence', 'Payoff', 'Cliffhanger'] as const;
export const FACTS = ['Location', 'Age', 'Prop', 'Possession', 'Injury', 'Identity', 'Terminology', 'Other'] as const;

export interface RecordDetails {
  storyline?: string;
  marker?: typeof MARKERS[number];
  timing?: typeof TIMINGS[number];
  storyDate?: string;
  factType?: typeof FACTS[number];
  subject?: string;
  value?: string;
}

export function validateDetails(point: RecordDetails) {
  for (const value of [point.storyline, point.storyDate, point.subject, point.value]) {
    if (value !== undefined && (typeof value !== 'string' || value.length > 240)) throw new Error('Use up to 240 characters per story field.');
  }
  if ((point.marker !== undefined && !MARKERS.includes(point.marker)) ||
      (point.timing !== undefined && !TIMINGS.includes(point.timing)) ||
      (point.factType !== undefined && !FACTS.includes(point.factType))) {
    throw new Error('Choose a supported story marker, chronology or fact type.');
  }
  if (point.factType && (!point.subject?.trim() || !point.value?.trim())) {
    throw new Error('Enter both the subject and its value for this fact.');
  }
}

type Warning = { kind: 'date' | 'setup' | 'payoff' | 'cycle' | 'age'; title: string; action: string; evidence: StoryPoint[] };
const alternate = (point: StoryPoint) => point.timing === 'Uncertain' || point.timing === 'Alternative chronology';
function calendarDay(point: StoryPoint) {
  const date = point.storyDate?.trim();
  if (alternate(point) || !date || !/^\d{4}-\d\d-\d\d$/.test(date)) return;
  const day = new Date(date);
  return Number.isFinite(day.getTime()) && day.toISOString().startsWith(date) ? date : undefined;
}

/** Only accepts projected records. Never resolves a missing cause against the full store. */
export function storyWarnings(records: StoryPoint[]): Warning[] {
  const findings: Warning[] = [];
  const byId = new Map(records.map(point => [point.id, point]));
  const answered = new Set(records.filter(item => item.marker === 'Payoff').map(item => item.causeId));
  const checked = new Set<string>();
  const ages = new Map<string, StoryPoint>();
  let latest: StoryPoint | undefined;
  for (const record of [...records].sort((a,b) => a.storyOrder - b.storyOrder)) {
    const cause = byId.get(record.causeId ?? '');
    if (record.marker === 'Payoff' && !cause) findings.push({kind: 'payoff', title: record.title, action: 'No setup linked in this view. Check the scope or link an earlier event.', evidence:[record]});
    if (record.kind === 'event' && ['Setup','Foreshadowing','Cliffhanger'].includes(record.marker ?? '') && !answered.has(record.id)) {
      findings.push({kind:'setup', title:record.title, action:'No linked payoff in this view. Check the thread before resolving it.', evidence:[record]});
    }
    const date = calendarDay(record);
    if (date) {
      if (latest && calendarDay(latest)! > date && latest.storyOrder < record.storyOrder) {
        findings.push({kind:'date', title:'Calendar dates run backwards', action:'Compare the dates with story order. Mark intentional alternate chronology separately.', evidence:[latest, record]});
      } else if (!latest || calendarDay(latest)! < date) latest = record;
    }
    if (!alternate(record) && record.factType === 'Age' && record.subject && /^\d+$/.test(record.value ?? '')) {
      const key = record.subject.trim().toLowerCase();
      const previous = ages.get(key);
      if (previous && previous.storyOrder < record.storyOrder && Number(previous.value) > Number(record.value)) {
        findings.push({kind:'age', title:`${record.subject} gets younger in story time`, action:'Review the ages and the position of the two scenes in the chronology.', evidence:[previous, record]});
      }
      ages.set(key, record);
    }
    const path = new Map<string, StoryPoint>();
    let cursor: StoryPoint | undefined = record;
    while (cursor && !checked.has(cursor.id)) {
      if (path.has(cursor.id)) {
        const cycle = [...path.values()];
        findings.push({kind:'cycle', title:'Circular cause and effect', action:'Follow these causes and review which event starts the chain.', evidence:cycle.slice(cycle.indexOf(cursor))});
        break;
      }
      path.set(cursor.id, cursor);
      cursor = byId.get(cursor.causeId ?? '');
    }
    for (const id of path.keys()) checked.add(id);
  }
  return findings;
}
