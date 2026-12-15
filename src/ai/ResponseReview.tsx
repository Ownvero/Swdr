import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Copy, TextCursorInput } from 'lucide-react';
import { useMemo, useState } from 'react';
import { decodeFountain } from '../interchange/screenplay';
import type { Beat, Block, Project, WorkspaceViewProps } from '../model';
import { sourceLabel } from '../story/source';
import { parseBeats } from './beats';
import { fountain, type Material } from './context';
import type { AiMode } from './specialists';

export type Additions = { blocks: Block[]; beats: Beat[] };

function suggestions(output: string, mode: AiMode) {
  if (mode === 'outline') return parseBeats(output).map(beat => ({
    label: beat.title, description: beat.notes, blocks: [], beats: [{ ...beat, id: crypto.randomUUID() }]
  }));
  if (mode !== 'continue' && mode !== 'dialogue') return [];
  try {
    // Keep each cue and its dialogue together. Only show text which will actually be inserted.
    const groups: Block[][] = [];
    const parsed = decodeFountain(output.replace(/```\w*/g, ''), 'AI draft').document.blocks;
    for (const block of parsed) {
      if (!block.text.trim()) continue;
      const previous = groups.at(-1);
      if (previous && (block.kind === 'dialogue' || block.kind === 'parenthetical' || block.dual === 'right')) {
        previous.push(block);
      } else groups.push([{ ...block, sceneNumber: undefined }]);
    }
    return groups.map(blocks => ({
      label: fountain(blocks) || blocks[0].text, description: undefined, blocks, beats: []
    }));
  } catch {
    // A provider can return prose, markdown or an empty snippet. It remains available to copy.
    return [];
  }
}

interface Props {
  project: Project;
  output: string;
  mode: AiMode;
  material: Material;
  hasAnchor: boolean;
  onApply?: (selected: Additions) => void;
  onSource?: WorkspaceViewProps['onOpenSource'];
  onStatus: WorkspaceViewProps['onStatus'];
  onRetry?: () => void;
  onReject: () => void;
}

export function ResponseReview({ project, output, mode, material, hasAnchor, onApply, onSource, onStatus, onRetry, onReject }: Props) {
  const candidates = useMemo(() => suggestions(output, mode), [output, mode]);
  const [deselected, setDeselected] = useState<number[]>([]);
  const chosen = candidates.filter((_, index) => !deselected.includes(index));
  const beats = mode === 'outline';
  const tags = new Set(output.match(/\[S\d+\]/g) ?? []);
  const cited = material.evidence.filter(item => tags.has(item.tag));
  const unknown = [...tags].filter(tag => !cited.some(item => item.tag === tag));
  const canApply = !!onApply && candidates.length > 0;

  async function copy() {
    try { await navigator.clipboard.writeText(output); onStatus('Copied to clipboard.'); }
    catch { onStatus('Select the response to copy it manually.'); }
  }

  return <>
    <Grid columns={{ minWidth: 240, max: 2, repeat: 'fit' }} gap={4}>
      {material.original && <VStack gap={2}>
        <Text type="label">Manuscript</Text>
        <pre className="is-script">{material.original}</pre>
      </VStack>}
      <VStack gap={2}>
        <Text type="label">{canApply ? 'Choose what to add' : 'Suggestion'}</Text>
        {canApply ? <VStack className="ai-choices" gap={3}>
          {candidates.map((item, index) => <CheckboxInput key={index} size="sm" label={item.label}
            description={item.description} value={!deselected.includes(index)}
            onChange={include => setDeselected(previous => include ? previous.filter(i => i !== index) : [...previous, index])} />)}
        </VStack> : <pre>{output}</pre>}
      </VStack>
    </Grid>
    {canApply && <Text type="supporting" size="sm">{chosen.length} of {candidates.length} selected · {beats ? 'Append to the outline' :
      hasAnchor ? 'Insert after the current passage' : 'Append to the end of the script'}. Your existing text stays in place.</Text>}
    {onSource && cited.length > 0 && <HStack gap={1} wrap="wrap" aria-label="Check cited passages">
      {cited.map(item => <Button key={item.tag} size="sm" variant="ghost" label={`${item.tag} ${sourceLabel(project, item.source)}`}
        onClick={() => onSource(item.source)} />)}
    </HStack>}
    {!!unknown.length && <Text type="supporting">No source in this request for {unknown.join(', ')}.</Text>}
    <HStack gap={2} wrap="wrap">
      {canApply && <Button label={beats ? `Add ${chosen.length} beats to outline` : 'Insert into script'} size="sm" variant="primary"
        icon={<TextCursorInput size={14} aria-hidden="true" />} isDisabled={!chosen.length} onClick={() => onApply({
          blocks: chosen.flatMap(item => item.blocks), beats: chosen.flatMap(item => item.beats)
        })} />}
      <Button label="Reject suggestion" size="sm" variant="secondary" onClick={onReject} />
      <Button label="Try again" size="sm" variant="ghost" isDisabled={!onRetry} onClick={onRetry} />
      <Button label="Copy" size="sm" variant="ghost" icon={<Copy size={14} aria-hidden="true" />} onClick={() => void copy()} />
    </HStack>
  </>;
}
