import { Button } from '@astryxdesign/core/Button';
import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack } from '@astryxdesign/core/HStack';
import { Item } from '@astryxdesign/core/Item';
import { Slider } from '@astryxdesign/core/Slider';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { useState } from 'react';
import { ProPrompt, useAccess } from '../workspace/access';
import { newId } from '../model';
import type { Asset, DocumentModel, Project } from '../model';
import { PhotoDrop } from '../production/media';
import { getProductionPlan } from '../production/model';
import { addAssets } from '../production/photos';
import { biographyFields, castingStatuses, credits, emptyCasting, localImage, portraitRights, validCreditUrl } from './casting';
import type { Casting, Performer, Portrait } from './casting';
import { CHARACTER_STATUSES, getStory } from './series-model';
import type { Character } from './series-model';
import { fields } from './source';
import { storyBillings } from './story-profile';
import { Choice, FormError, initialSource, SourceFields, StoryDialog } from './StoryControls';
import { CharacterAvatar } from './Portrait';

const options = (values: readonly string[]) => values.map(value => ({ value, label: value }));

function CastingEditor({ project, casting, update }: {
  project: Project;
  casting: Casting;
  update: (value: Casting) => void;
}) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const [part, setPart] = useState('');
  const [status, setStatus] = useState('Provisional');
  const needle = query.trim().toLocaleLowerCase('en-GB');
  const candidates = project.documents.flatMap(document => (getProductionPlan(project, document.id)?.people ?? [])
    .filter(person => person.type === 'Cast' && person.role.trim())
    .map(person => ({ id: person.id, artist: person.role, label: [person.role, person.name, document.title].join(' · ') })));
  const candidate = candidates.find(person => person.id === selected);
  const add = () => {
    const name = candidate?.artist || query.trim();
    if (!name) return;
    const performer: Performer = { id: newId(), name, personId: candidate?.id };
    update({
      ...casting,
      performers: [...casting.performers, performer],
      assignments: [...casting.assignments, { id: newId(), performerId: performer.id, part: part.trim(), status: status as typeof castingStatuses[number] }]
    });
    setQuery('');
    setSelected('');
    setStatus('Provisional');
    setPart('');
  };
  return <VStack gap={3}>
    <Text size="sm" color="secondary">Search the production cast or enter a new name. Mark a previous performer as Former to keep their record.</Text>
    <TextInput label="Performer name" value={query} onChange={value => { setQuery(value); setSelected(''); }} hasClear />
    {candidates.length > 0 && <Choice label="Production matches" value={selected} onChange={setSelected}
      options={[{ value: '', label: 'Use entered name' }, ...candidates.filter(item => item.label.toLocaleLowerCase('en-GB').includes(needle))
        .map(item => ({ value: item.id, label: item.label }))]} />}
    <Grid columns={{ minWidth: 148, repeat: 'fit' }} gap={3}>
      <Choice label="Casting status" value={status} onChange={setStatus} options={options(castingStatuses)} />
      <TextInput label="Part or period" value={part} onChange={setPart} placeholder="Season 2, younger self…" />
    </Grid>
    <HStack><Button label="Add performer" size="sm" isDisabled={!candidate && !query.trim()} onClick={add} /></HStack>
    {credits({ casting }).map(entry => <VStack gap={2} key={entry.id}>
      <Divider />
      <Item label={entry.performer.name} description={entry.part || (entry.performer.personId ? 'Production cast' : undefined)}
        endContent={<Button size="sm" variant="ghost" label="Remove" onClick={() => update({
          performers: casting.performers.filter(person => person.id !== entry.performer.id),
          assignments: casting.assignments.filter(item => item.performerId !== entry.performerId),
          portraits: casting.portraits.filter(item => item.performerId !== entry.performerId)
        })} />} />
      <Choice label={'Status for ' + entry.performer.name} size="sm" value={entry.status} options={options(castingStatuses)}
        onChange={value => update({ ...casting, assignments: casting.assignments.map(item => item.id === entry.id
          ? { ...item, status: value as typeof entry.status } : item) })} />
    </VStack>)}
  </VStack>;
}

export function CharacterFormDialog({ project, document, character, save, onDelete, close }: {
  project: Project;
  document: DocumentModel;
  character?: Character;
  save: (character: Character, added: Asset[]) => boolean;
  onDelete: (characterId: string) => void;
  close: () => void;
}) {
  const access = useAccess();
  const manageCasting = access.has('casting');
  const billings = storyBillings(project.kind);
  const [draft, setDraft] = useState<Character>(() => character ?? {
    id: newId(), name: '', role: '', aliases: [], motivation: '', conflict: '', status: 'Active', billing: billings[0],
    source: initialSource(project, document)!
  });
  const [aliases, setAliases] = useState(draft.aliases.join('\n'));
  const [page, setPage] = useState('Profile');
  const [added, setAdded] = useState<Asset[]>([]);
  const [kind, setKind] = useState<Portrait['kind']>('Character');
  const [performerId, setPerformerId] = useState('');
  const [rights, setRights] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const patch = (edit: Partial<Character>) => setDraft(prev => ({ ...prev, ...edit }));
  const preview = addAssets(project, added);
  const casting = draft.casting ?? emptyCasting();
  const actors = credits(draft).filter(entry => entry.status !== 'Former');
  const actor = actors.find(item => item.performer.id === performerId) ?? actors[0];
  const photo = casting.portraits.find(item => item.kind === kind && (kind !== 'Headshot' || item.performerId === actor?.performerId));
  const legacy = kind === 'Character' && (draft.photoAssetId || localImage(draft.portraitUrl));
  const authorised = rights || photo?.rights;
  const images = project.assets.filter(item => localImage(item.dataUrl));
  const duplicates = getStory(project).draft.characters.filter(item => item.id !== draft.id && [item.name, ...item.aliases].some(name =>
    [draft.name, ...fields(aliases)].some(value => name.toLocaleLowerCase('en-GB') === value.trim().toLocaleLowerCase('en-GB'))));
  function setPhoto(next?: Portrait) {
    const others = casting.portraits.filter(item => item !== photo)
      .map(item => next?.preferred && item.preferred ? { ...item, preferred: false } : item);
    patch({ casting: { ...casting, portraits: next ? [next, ...others] : others },
      ...kind === 'Character' ? { photoAssetId: undefined, portraitUrl: undefined } : {} });
  }
  function selectAsset(assets: Asset[], upload: boolean) {
    const asset = assets[0];
    if (!asset || !authorised || (kind === 'Headshot' && !actor)) return;
    if (upload) setAdded(prev => [...prev, asset]);
    setPhoto({ assetId: asset.id, kind, preferred: photo?.preferred, performerId: kind === 'Headshot' ? actor?.performerId : undefined,
      rights: authorised as Portrait['rights'], credit: '', sourceUrl: '', selectedAt: new Date().toISOString(), crop: { x: 50, y: 50, zoom: 1 } });
    setRights('');
  }
  function submit() {
    if (!draft.name.trim() || !draft.source) return setError('Enter a name and choose an exact source line.');
    if (casting.portraits.some(item => !validCreditUrl(item.sourceUrl))) return setError('Enter an HTTP or HTTPS source URL without a password, or leave it blank.');
    const next = { ...draft, name: draft.name.trim(), aliases: [...new Set(fields(aliases))] };
    if (save(next, added.filter(item => casting.portraits.some(record => record.assetId === item.id)))) close();
  }
  const selected: Character = page === 'Portrait' && photo ? { ...draft, photoAssetId: undefined, portraitUrl: undefined,
    casting: { ...casting, portraits: [photo] } } : draft;
  return <StoryDialog title={character ? 'Edit ' + character.name : 'Add character'}
    subtitle="Changes are saved with this character in the working draft." width={800} onClose={close} onSubmit={submit}
    footer={<HStack gap={2} align="center" justify="between" wrap="wrap" width="100%">
      <HStack gap={2}>
        {character && (confirmDelete ? <>
          <Button size="sm" variant="destructive" label="Confirm delete" onClick={() => { onDelete(character.id); close(); }} />
          <Button size="sm" variant="ghost" label="Keep" onClick={() => setConfirmDelete(false)} />
        </> : <Button size="sm" variant="ghost" label="Delete character" onClick={() => setConfirmDelete(true)} />)}
      </HStack>
      <HStack gap={2}>
        <Button label="Cancel" onClick={close} />
        <Button type="submit" variant="primary" label="Save character" isDisabled={!draft.source || !draft.name.trim()} />
      </HStack>
    </HStack>}>
    <TabList value={page} onChange={setPage} aria-label="Character details" hasDivider>
      {['Profile', ...(manageCasting ? ['Biography', 'Casting'] : []), 'Portrait', 'Notes & files'].map(tab => <Tab key={tab} value={tab} label={tab} />)}
    </TabList>
    <FormError>{error}</FormError>
    <HStack gap={5} align="start" wrap="wrap">
      <VStack as="aside" gap={2} width="11rem">
        <CharacterAvatar project={preview} character={{ ...selected, name: draft.name.trim() || 'Character' }} size="fill" shape="rounded" />
        <Button label="Choose portrait" onClick={() => setPage('Portrait')} size="sm" />
        {!selected.casting?.portraits.length && !selected.photoAssetId && !localImage(selected.portraitUrl) && <>
          <Button size="sm" variant="ghost" label="Next illustration"
            onClick={() => patch({ avatarDesign: ((draft.avatarDesign ?? 0) % 10000) + 1 })} />
          {draft.avatarDesign && <Button size="sm" variant="ghost" label="Reset illustration" onClick={() => patch({ avatarDesign: character?.avatarDesign })} />}
        </>}
        {page === 'Portrait' && photo && <>
          {(['zoom', 'x', 'y'] as const).map(key => <Slider key={key} label={key === 'zoom' ? 'Zoom' : key === 'x' ? 'Horizontal position' : 'Vertical position'}
            value={photo.crop[key]} min={key === 'zoom' ? 1 : 0} max={key === 'zoom' ? 3 : 100} step={key === 'zoom' ? 0.05 : 1}
            onChange={(value: number) => setPhoto({ ...photo, crop: { ...photo.crop, [key]: value } })} />)}
          <Button size="sm" variant="ghost" label="Reset crop" onClick={() => setPhoto({ ...photo, crop: { x: 50, y: 50, zoom: 1 } })} />
        </>}
      </VStack>
      <VStack gap={3} style={{ flex: '1 1 21rem', minWidth: 0 }}>
        {page === 'Profile' && <>
          <Grid columns={{ minWidth: 162, repeat: 'fit' }} gap={3}>
            <TextInput label="Name" value={draft.name} onChange={name => patch({ name })} isRequired />
            <TextInput label="Role" value={draft.role} onChange={role => patch({ role })} placeholder="Protagonist, mentor…" />
            <Choice label="Billing" value={draft.billing ?? ''} onChange={billing => patch({ billing })} options={options(billings)} />
            <Choice label="Status" value={draft.status ?? 'Active'} onChange={status => patch({ status: status as Character['status'] })}
              options={options(CHARACTER_STATUSES)} />
          </Grid>
          <TextArea label="Character overview" value={draft.bio ?? ''} onChange={bio => patch({ bio })} rows={2} />
          <TextArea label="Aliases, one per line" value={aliases} onChange={setAliases} rows={2} />
          {duplicates.length > 0 && <Text size="sm">Also used by {duplicates.map(item => item.name).join(', ')}. Remove an alias to separate the dialogue counts.</Text>}
          <SourceFields project={project} value={draft.source} onChange={source => { if (source) patch({ source }); }} />
        </>}
        {manageCasting && page === 'Biography' && <>
          <TextArea label="Core motivation" value={draft.motivation} onChange={motivation => patch({ motivation })} rows={2} />
          <TextArea label="Conflict" value={draft.conflict} onChange={conflict => patch({ conflict })} rows={2} />
          <Grid columns={{ minWidth: 174, repeat: 'fit' }} gap={3}>
            {biographyFields.map(field => <TextArea key={field} label={field} rows={2} value={draft.biography?.[field] ?? ''}
              onChange={value => patch({ biography: { ...draft.biography, [field]: value } })} />)}
          </Grid>
        </>}
        {manageCasting && page === 'Casting' && <CastingEditor project={project} casting={casting} update={value => patch({ casting: value })} />}
        {page === 'Portrait' && <>
          <Text size="sm" color="secondary">Your preferred image appears in the gallery, profile and relationship map. Without a preference, a character portrait takes priority. Use images you have permission to share.</Text>
          <Choice label="Image type" value={kind} onChange={value => { setKind(value as Portrait['kind']); setRights(''); }}
            options={[{ value: 'Character', label: 'Character portrait' }, { value: 'Headshot', label: 'Performer headshot', isDisabled: !actors.length || !manageCasting },
              { value: 'Reference', label: 'Visual reference' }]} />
          {kind === 'Headshot' && <Choice label="Performer" value={actor?.performerId ?? ''} onChange={value => { setPerformerId(value); setRights(''); }}
            options={actors.map(item => ({ value: item.performerId, label: [item.performer.name, item.status, item.part].filter(Boolean).join(' · ') }))} />}
          <Choice label="Image rights" value={authorised ?? ''} options={[{ value: '', label: 'Confirm your rights before choosing an image' }, ...options(portraitRights)]}
            onChange={value => {
              setRights(value);
              if (photo && value) setPhoto({ ...photo, rights: value as Portrait['rights'] });
            }} />
          {images.length > 0 && <Choice label="Select a project image" isDisabled={!authorised}
            value={images.some(item => item.id === photo?.assetId) ? photo!.assetId : ''}
            options={[{ value: '', label: 'Choose from Files' }, ...images.map(item => ({ value: item.id, label: item.name }))]}
            onChange={id => selectAsset(images.filter(item => item.id === id), false)} />}
          <PhotoDrop label={photo || legacy ? 'Replace portrait' : 'Upload portrait'} description="Stored in this project at up to 512 pixels."
            disabled={!authorised} onAssets={assets => selectAsset(assets, true)} />
          {photo && <>
            <HStack>
              <Button size="sm" label={photo.preferred ? 'Use automatic portrait' : 'Use as preferred portrait'}
                onClick={() => setPhoto({ ...photo, preferred: !photo.preferred })} />
            </HStack>
            <TextInput label="Attribution" value={photo.credit} onChange={credit => setPhoto({ ...photo, credit })} />
            <TextInput label="Source URL" value={photo.sourceUrl} onChange={sourceUrl => setPhoto({ ...photo, sourceUrl })} />
          </>}
          {!manageCasting && <ProPrompt feature="casting" compact />}
          {(photo || legacy) && <Button label="Remove portrait" size="sm" onClick={() => { setPhoto(); setRights(''); }} />}
        </>}
        {page === 'Notes & files' && <>
          <TextArea label="Writer notes" value={draft.notes ?? ''} rows={4} onChange={notes => patch({ notes })} />
          {project.assets.length > 0 && <CheckboxList label="Attached project files" density="compact" value={draft.assetIds ?? []}
            onChange={assetIds => patch({ assetIds })}>
            {project.assets.map(asset => <CheckboxListItem key={asset.id} value={asset.id} label={asset.name} />)}
          </CheckboxList>}
        </>}
      </VStack>
    </HStack>
  </StoryDialog>;
}
