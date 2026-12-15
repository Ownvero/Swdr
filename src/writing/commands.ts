import { useSyncExternalStore } from 'react';
import type { BlockKind } from '../model';
import { ELEMENT_ORDER, ELEMENTS } from './pm/elements';

export const isApple = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');
const tools = {
  menu: ['Element menu', 'mod+e', 'f2'],
  save: ['Save draft', 'mod+s'],
  undo: ['Undo', 'mod+z'],
  redo: ['Redo', 'mod+shift+z', 'mod+y'],
  find: ['Find', 'mod+f'],
  replace: ['Replace', isApple ? 'mod+alt+f' : 'mod+h'],
  bold: ['Bold', 'mod+b'],
  italic: ['Italic', 'mod+i'],
  underline: ['Underline', 'mod+u'],
  comment: ['Add comment', 'mod+alt+m'],
  previousAlternate: ['Previous alternate', 'mod+alt+up'],
  nextAlternate: ['Next alternate', 'mod+alt+down'],
  focus: ['Focus mode', 'mod+shift+f'],
  print: ['Print screenplay', 'mod+p'],
  export: ['Export screenplay', 'mod+shift+e']
} as const;

export type WritingCommand = BlockKind | keyof typeof tools;
export type Binding = { id: WritingCommand; label: string; key: string; alias?: string; element?: BlockKind };
export type Transition = 'enter' | 'enterEmpty' | 'tab' | 'shiftTab';
type Transitions = Partial<Record<BlockKind, Partial<Record<Transition, BlockKind>>>>;
type Keys = Partial<Record<WritingCommand, string>>;

export const defaults: Binding[] = [
  ...ELEMENT_ORDER.map(element => {
    const { label, digit } = ELEMENTS[element];
    return {
      id: element, element, label,
      key: digit === null ? 'mod+shift+8' : 'mod+' + digit,
      // Earlier builds hard-coded Option/Alt + 8 for notes. Never reinterpret it as cast.
      alias: digit === 8 ? undefined : 'mod+alt+' + (digit ?? 8)
    };
  }),
  ...(Object.keys(tools) as (keyof typeof tools)[]).map(id => {
    const [label, key, alias] = tools[id];
    return { id, label, key, alias };
  })
];

export const platformLabel = (chord: string, apple = isApple) => {
  const labels: Record<string, string> = {
    mod: apple ? '⌘' : 'Ctrl', alt: apple ? '⌥' : 'Alt', shift: apple ? '⇧' : 'Shift', up: '↑', down: '↓'
  };
  return chord.split('+').map(key => labels[key] ?? key.toUpperCase()).join(apple ? '' : '+');
};

type KeyEvent = Pick<KeyboardEvent, 'key' | 'code'> & Partial<Pick<KeyboardEvent,
  'isComposing' | 'keyCode' | 'defaultPrevented' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'getModifierState'>>;

export function ignoreKey(event: KeyEvent) {
  return event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.key === 'Dead'
    || event.key === 'Process' || event.getModifierState?.('AltGraph');
}

/** Use the number row on layouts with symbols in the unshifted positions.
 * Keep local letter mnemonics where possible and use physical keys for non-Latin input. */
export function keyChord(event: KeyEvent, apple = isApple): string | undefined {
  if (ignoreKey(event)) return;
  if (!event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && event.key === 'F2') return 'f2';
  if (apple ? (!event.metaKey || event.ctrlKey) : (!event.ctrlKey || event.metaKey)) return;
  const name = event.key.toLowerCase();
  let key = '';
  if (/^Digit[0-9]$/.test(event.code)) key = event.code.at(-1)!;
  else if (/^[a-z0-9]$/.test(name)) key = name;
  else if (/^Key[A-Z]$/.test(event.code)) key = event.code.slice(-1).toLowerCase();
  else if (name === 'arrowup' || name === 'arrowdown') key = name.slice(5);
  else return;
  return 'mod+' + (event.altKey ? 'alt+' : '') + (event.shiftKey ? 'shift+' : '') + key;
}

export const preferenceKey = 'swdr.shortcuts.v2';
export const transitionLabels = {
  enter: 'Enter after text', enterEmpty: 'Enter on a blank line', tab: 'Tab', shiftTab: 'Shift + Tab'
};
export const transitionKeys = Object.keys(transitionLabels) as Transition[];
const reserved = new Set(['mod+k', 'mod+a', 'mod+x', 'mod+c', 'mod+v', 'mod+shift+v',
  'mod+t', 'mod+q', 'mod+w', 'mod+n', 'mod+l', 'mod+r', 'mod+shift+t', 'mod+shift+w', 'mod+shift+n']);
const valid = /^mod\+(?:alt\+)?(?:shift\+)?(?:[a-z0-9]|up|down)$/;

function buildSettings(keys: Keys, transitions: Transitions) {
  const bindings = {} as Record<WritingCommand, Binding>;
  const byKey = new Map<string, WritingCommand>();
  for (const item of defaults) {
    const key = keys[item.id] ?? item.key;
    const alias = key === item.key || item.id === 'menu' ? item.alias : undefined;
    bindings[item.id] = { ...item, key, alias };
    byKey.set(key, item.id);
    if (alias) byKey.set(alias, item.id);
  }
  return { keys, transitions, bindings, byKey };
}
export type WritingSettings = ReturnType<typeof buildSettings>;

export function conflict(settings: WritingSettings, id: WritingCommand, chord: string): string | undefined {
  if (!valid.test(chord)) return 'Use ' + platformLabel('mod') + ' with a letter or number.';
  if (reserved.has(chord)) return 'Reserved for navigation, selection or the clipboard.';
  const taken = settings.byKey.get(chord);
  if (taken && taken !== id) return 'Already assigned to ' + settings.bindings[taken].label + '.';
}

/** Accept only known ids and valid bindings. Preserve an untouched source copy for older clients. */
export function parseSettings(input: unknown): WritingSettings {
  const keys: Keys = {};
  const transitions: Transitions = {};
  if (!input || typeof input !== 'object') return buildSettings(keys, transitions);
  const data = input as { keys?: Keys; transitions?: Transitions };
  const incoming = data.keys ?? input as Keys;
  for (const { id, key, alias } of defaults) {
    const raw = incoming[id];
    if (typeof raw !== 'string') continue;
    const chord = raw.toLowerCase().replace(/^(?:cmd|ctrl|command|control)\+/, 'mod+').replace('+option+', '+alt+');
    if (chord !== key && (data.keys || chord !== alias) && valid.test(chord) && !reserved.has(chord)) keys[id] = chord;
  }
  // Resolve the final map together, so moving two commands via a temporary binding can swap them.
  // If damaged settings collide, give defaults priority and restore affected overrides.
  for (;;) {
    const collisions = new Set<WritingCommand>();
    const used = new Map<string, WritingCommand>();
    for (const binding of Object.values(buildSettings(keys, transitions).bindings)) {
      for (const chord of [binding.key, binding.alias]) {
        if (!chord) continue;
        const first = used.get(chord);
        if (first) {
          if (keys[first]) collisions.add(first);
          if (keys[binding.id]) collisions.add(binding.id);
        }
        used.set(chord, binding.id);
      }
    }
    if (!collisions.size) break;
    for (const id of collisions) delete keys[id];
  }
  for (const kind of ELEMENT_ORDER) {
    for (const key of transitionKeys) {
      const next = data.transitions?.[kind]?.[key];
      if (next && ELEMENT_ORDER.includes(next)) (transitions[kind] ??= {})[key] = next;
    }
  }
  return buildSettings(keys, transitions);
}

function readSettings() {
  try {
    return parseSettings(JSON.parse(localStorage.getItem(preferenceKey) ?? localStorage.getItem('swdr.shortcuts.v1') ?? '{}'));
  } catch { return parseSettings(null); }
}

let current = readSettings();
const subscribers = new Set<() => void>();
function publish(settings: WritingSettings) {
  current = settings;
  subscribers.forEach(notify => notify());
}
function onStorage(event: StorageEvent) {
  if (!event.key || event.key === preferenceKey) publish(readSettings());
}
function subscribe(notify: () => void) {
  subscribers.add(notify);
  if (subscribers.size === 1) {
    window.addEventListener('storage', onStorage);
    // Preferences may have changed in another tab while this editor was closed.
    publish(readSettings());
  }
  return () => {
    subscribers.delete(notify);
    if (!subscribers.size) window.removeEventListener('storage', onStorage);
  };
}
export const getWritingSettings = () => current;
export const useWritingSettings = () => useSyncExternalStore(subscribe, getWritingSettings);
export function setWritingSettings(keys: Keys, transitions: Transitions): boolean {
  const next = parseSettings({ keys, transitions });
  publish(next);
  try {
    localStorage.setItem(preferenceKey, JSON.stringify({ keys: next.keys, transitions: next.transitions }));
    return true;
  } catch { return false; }
}

export function transitionTarget(kind: BlockKind, action: Transition, blank = false): BlockKind {
  const configured = current.transitions[kind]?.[action];
  if (configured) return configured;
  if (action === 'tab' && !blank && kind === 'character') return 'dialogue';
  return ELEMENTS[kind][action];
}

export const writerCommandEvent = 'swdr:writing-command';
