import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import type { FormEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { useState } from 'react';
import { PROJECT_KINDS, type ProjectKind } from './model';
import { PROJECT_LABELS, TEMPLATES, type HomeProps } from './Home';

export default function NewProjectDialog({ initialKind, onClose, create }: { initialKind: ProjectKind; onClose: () => void; create: HomeProps['create'] }) {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ProjectKind>(initialKind);
  const [synopsis, setSynopsis] = useState('');
  const [seasons, setSeasons] = useState(1);
  const [episodesPerSeason, setEpisodesPerSeason] = useState(1);
  const [folderPerSeason, setFolderPerSeason] = useState(false);
  const episodicKind = kind === 'series' || kind === 'documentary';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    create(
      title.trim(),
      kind,
      synopsis.trim(),
      episodicKind ? { seasons, episodesPerSeason, folderPerSeason } : undefined
    );
    onClose();
  }
  return <Dialog isOpen onOpenChange={open => { if (!open) onClose(); }} width={500} maxHeight="88dvh" purpose="form">
    <form onSubmit={submit} className="home-dialog-form">
      <Layout
        header={<DialogHeader title="New project" subtitle="Choose a format. You can add seasons, episodes and folders at any time." onOpenChange={open => { if (!open) onClose(); }} />}
        content={<LayoutContent>
          <VStack gap={3}>
            <TextInput label="Title" value={title} onChange={setTitle} placeholder="Project title" isRequired />
            <Selector label="Format" value={kind} onChange={value => setKind(value as ProjectKind)}
              options={PROJECT_KINDS.map(item => ({ value: item, label: PROJECT_LABELS[item], description: TEMPLATES[item] }))} />
            {episodicKind && <>
              <HStack gap={3} wrap="wrap">
                <NumberInput label="Seasons" value={seasons} min={1} max={10} onChange={value => setSeasons(Math.max(1, Number(value) || 1))} />
                <NumberInput label="Episodes per season" value={episodesPerSeason} min={1} max={24} onChange={value => setEpisodesPerSeason(Math.max(1, Number(value) || 1))} />
              </HStack>
              <HStack gap={1} align="center" wrap="wrap">
                <Text type="supporting" color="secondary" size="xsm">Quick season size:</Text>
                {[1, 6, 8, 10, 12].map(preset => (
                  <Button
                    key={preset}
                    size="sm"
                    variant={episodesPerSeason === preset ? 'secondary' : 'ghost'}
                    label={preset === 1 ? '1 ep' : `${preset} eps`}
                    onClick={() => setEpisodesPerSeason(preset)}
                  />
                ))}
              </HStack>
              <CheckboxInput
                label="Create a folder for each season"
                description={`Keeps ${seasons > 1 ? `Season 1–${seasons}` : 'Season 1'} scripts grouped cleanly in your project binder.`}
                value={folderPerSeason}
                onChange={setFolderPerSeason}
              />
            </>}
            <TextArea label="Synopsis" value={synopsis} onChange={setSynopsis} isOptional />
          </VStack>
        </LayoutContent>}
        footer={<LayoutFooter>
          <HStack gap={2} justify="end">
            <Button label="Cancel" variant="secondary" onClick={onClose} />
            <Button label="Create project" variant="primary" type="submit" isDisabled={!title.trim()} />
          </HStack>
        </LayoutFooter>}
      />
    </form>
  </Dialog>;
}
