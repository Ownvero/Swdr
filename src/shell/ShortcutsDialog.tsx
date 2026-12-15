import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Kbd } from '@astryxdesign/core/Kbd';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, TableBody, TableCell, TableRow } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import type { BlockKind } from '../model';
import {
  conflict, ignoreKey, keyChord, platformLabel, setWritingSettings, transitionKeys,
  transitionLabels, transitionTarget, useWritingSettings, type WritingCommand
} from '../writing/commands';
import { ELEMENT_ORDER, ELEMENTS } from '../writing/pm/elements';
import { shortcutGroups } from './shortcuts';

function Keys({ keys }: { keys: string[] }) {
  return <HStack gap={1} vAlign="center" hAlign="end" wrap="wrap">
    {keys.map((combo, index) => <HStack key={combo} gap={1} vAlign="center">
      {index > 0 && <Text type="supporting">or</Text>}
      {combo.split(' ').map((step, position) => <HStack key={step + position} gap={1} vAlign="center">
        {position > 0 && <Text type="supporting">then</Text>}
        <Kbd keys={step} />
      </HStack>)}
    </HStack>)}
  </HStack>;
}

const elements = ELEMENT_ORDER.map(value => ({ value, label: ELEMENTS[value].label }));

export function ShortcutsDialog({ isOpen, onOpenChange }: { isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  const settings = useWritingSettings();
  const { keys, bindings, transitions } = settings;
  const [mode, setMode] = useState<'guide' | 'remap' | 'flow'>('guide');
  const [record, setRecord] = useState<WritingCommand>();
  const [kind, setKind] = useState<BlockKind>('action');
  const [message, setMessage] = useState('');

  function status(success: boolean, result: string) {
    setMessage(success ? result : 'Device storage unavailable. This change applies to the current session only.');
  }

  useEffect(() => {
    if (!record || !isOpen) return;
    const capture = (event: KeyboardEvent) => {
      if (ignoreKey(event)) return;
      if (event.key === 'Tab') { setRecord(undefined); setMessage(''); return; }
      const key = keyChord(event) ?? '';
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') { setRecord(undefined); setMessage(''); return; }
      if (['Meta', 'Alt', 'Control', 'Shift'].includes(event.key)) return;
      const problem = conflict(settings, record, key);
      if (problem) { setMessage(problem); return; }
      status(setWritingSettings({ ...keys, [record]: key }, transitions), bindings[record].label + ' now uses ' + platformLabel(key) + '.');
      setRecord(undefined);
    };
    window.addEventListener('keydown', capture, true);
    return () => window.removeEventListener('keydown', capture, true);
  }, [record, isOpen, settings, bindings, keys, transitions]);

  const groups = shortcutGroups(settings);
  return <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={840} maxHeight="86dvh">
    <Layout
      header={<DialogHeader title="Keyboard shortcuts" subtitle="Press ? outside a text field to return here." onOpenChange={onOpenChange} />}
      content={<LayoutContent>
        <VStack gap={4}>
          <HStack gap={1} vAlign="center" wrap="wrap">
            {([['guide', 'Reference'], ['remap', 'Change shortcuts'], ['flow', 'Element transitions']] as const).map(([value, label]) =>
              <Button key={value} label={label} variant={mode === value ? 'secondary' : 'ghost'} size="sm"
                onClick={() => { setMode(value); setRecord(undefined); setMessage(''); }} />)}
            {mode !== 'guide' && <Button label="Reset to defaults" variant="ghost" size="sm" onClick={() => {
              setRecord(undefined);
              status(setWritingSettings(mode === 'remap' ? {} : keys, mode === 'flow' ? {} : transitions), 'Defaults restored.');
            }} />}
          </HStack>
          {mode !== 'flow' && <Text type="supporting">{mode === 'guide'
            ? 'Some browsers reserve number shortcuts. In the manuscript, press F2, then a number, or choose an element from the toolbar.'
            : 'Choose a shortcut, then press a new combination with ' + platformLabel('mod') + '. Press Esc to cancel. Changes are saved on this device.'}</Text>}
          {message && <p role="status">{message}</p>}
          {mode === 'flow' ? <VStack gap={3}>
            <Selector label="Current element" options={elements} value={kind} onChange={value => setKind(value as BlockKind)} />
            <Text type="supporting">Choose which element follows. In the middle of a line, Enter preserves the element on both sides of the split.</Text>
            {transitionKeys.map(action => <Selector key={action} label={transitionLabels[action]} options={elements}
              value={transitionTarget(kind, action)} onChange={value => {
                const updated = { ...transitions, [kind]: { ...transitions[kind], [action]: value as BlockKind } };
                status(setWritingSettings(keys, updated), 'Element transitions saved.');
              }} />)}
            {kind === 'character' && <Text type="supporting">By default, Tab starts dialogue after a name and switches an empty cue to Transition.</Text>}
          </VStack> : <section className="shell-shortcut-groups">
            {groups.filter(group => mode === 'guide' || group.shortcuts.some(item => item.command)).map(group =>
              <section key={group.title} className="shell-shortcut-group">
                <Heading level={3}>{group.title}</Heading>
                <Table density="compact" dividers="rows">
                  <TableBody>
                    {group.shortcuts.map(({ command, label, keys }) => <TableRow key={label}>
                      <TableCell><Text type="body">{label}</Text></TableCell>
                      <TableCell>{mode === 'remap' && command ?
                        <Button label={record === command ? 'Press keys…' : platformLabel(bindings[command].key)}
                          tooltip={'Change shortcut for ' + label} size="sm" variant={record === command ? 'primary' : 'secondary'}
                          onClick={() => { setRecord(command); setMessage(''); }} />
                        : <Keys keys={keys} />}</TableCell>
                    </TableRow>)}
                  </TableBody>
                </Table>
              </section>)}
          </section>}
        </VStack>
      </LayoutContent>}
    />
  </Dialog>;
}
