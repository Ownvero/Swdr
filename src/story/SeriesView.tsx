import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Item } from '@astryxdesign/core/Item';
import { Kbd } from '@astryxdesign/core/Kbd';
import { Link } from '@astryxdesign/core/Link';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import {
  AlertTriangle, ArrowLeftRight, ArrowRight, CalendarClock, CheckCircle2, Clapperboard, Download, GitBranch, LayoutGrid,
  Network, Plus, ScanSearch, Theater, Trash2, Users
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { newId, sceneList, sourceFor } from '../model';
import type { DocumentModel, Project, WorkspaceViewProps } from '../model';
import { useAccess, ProPrompt } from '../workspace/access';
import { CharacterProfile } from './CharacterProfile';
import { CharacterFormDialog } from './CharacterForm';
import { addAssets } from '../production/photos';
import { PageHeader } from '../shell/PageHeader';
import { ArcTimeline } from './ArcTimeline';
import { CharacterLibrary } from './CharacterLibrary';
import { CharacterDossier } from './CharacterDossier';
import type { DossierPane } from './CharacterDossier';
import { MajorEventsTimeline } from './MajorEventsTimeline';
import { RelationshipWeb } from './RelationshipWeb';
import { StoryOverview } from './StoryOverview';
import { STORY_TABS } from '../shell/navigation';
import { StoryLanes, ReviewPrompts } from './StoryLanes';
import { TIMINGS, MARKERS, FACTS, validateDetails, type RecordDetails } from './record-review';
import { StoryMap } from './StoryMap';
import { downloadText, fileStem, sourceDocument, sourceText } from './source';
import {
  canonStates, flashbacks, pairKey,
  scanProjectScripts, scriptDiscoveryPreview, stageDoublingAnalysis
} from './series-analysis';
import {
  approveCanon, continuityConflicts, deleteCharacter, deleteStoryPoint, getStory, KNOWLEDGE,
  queryStory, storyEvidenceInScope, RELATIONSHIP_BONDS, RELATIONSHIPS, relationshipStates, revealTime, reviewException, saveCharacter,
  saveStoryPoint, sceneMatrix, sortStory, STORY_KINDS
} from './series-model';
import type {
  Character, KnowledgeState, RelationshipDirection, RelationshipState, SceneMatrixRow, StoryKind,
  StoryPoint, StoryScope, StoryState
} from './series-model';
import { storyStructure } from './story-profile';
import { useStoryAnalysis } from './use-story-analysis';
import type { StoryStructure } from './story-profile';
import { Choice, Empty, FormError, Glyph, initialSource, Pane, SourceButton, SourceFields, Split, StoryDialog } from './StoryControls';
import { CharacterAvatar, PointRows, QuietDotTag, relationshipStyle, typeLabels } from './StoryParts';
import type { CanonLookup, PointPrefill } from './StoryParts';

const PANES = ['Overview', 'Characters', 'Relationship web', 'Event ledger', 'Story map', 'Arcs and continuity', 'Scene matrix'] as const;
type View = (typeof PANES)[number];

const PANE_ICONS: Record<View, typeof Network> = {
  Overview: Clapperboard,
  'Relationship web': Network,
  'Story map': LayoutGrid,
  'Event ledger': CalendarClock,
  Characters: Users,
  'Scene matrix': Clapperboard,
  'Arcs and continuity': GitBranch
};

const viewSlug = (pane: View) => pane.toLowerCase().replace(/[^a-z0-9]+/g, '-');
function selectedPane(tab?: string): View {
  const index = STORY_TABS.findIndex(title => title.toLowerCase() === tab);
  return PANES[index] ?? PANES.find(pane => viewSlug(pane) === tab) ?? 'Overview';
}

interface EditorProps {
  project: Project;
  document: DocumentModel;
  close: () => void;
}

function PointFormDialog({ project, document, data, point, prefill, save, onDelete, close }: EditorProps & {
  data: StoryState;
  point?: StoryPoint;
  prefill?: PointPrefill;
  save: (point: StoryPoint) => boolean;
  onDelete?: (pointId: string) => void;
}) {
  const initialKind: StoryKind = point?.kind ?? prefill?.kind ?? 'event';
  const initialParticipants = point?.participants ?? prefill?.participants ?? [];
  const [kind, setKind] = useState<StoryKind>(initialKind);
  const [storyOrder, setStoryOrder] = useState<number>(point?.storyOrder ?? 10);
  const [title, setTitle] = useState(point?.title ?? prefill?.title ?? '');
  const [detail, setDetail] = useState(point?.detail ?? '');
  const [source, setSource] = useState(point?.source ?? prefill?.source ?? initialSource(project, document, data.scope));
  const [people, setPeople] = useState<string[]>(initialParticipants);
  const [fromCharId, setFromCharId] = useState<string>(initialParticipants[0] ?? '');
  const [toCharId, setToCharId] = useState<string>(initialParticipants[1] ?? '');
  const [relationship, setRelationship] = useState<RelationshipState>(point?.relationship ?? prefill?.relationship ?? 'Trust');
  const [direction, setDirection] = useState<RelationshipDirection>(point?.direction ?? prefill?.direction ?? 'mutual');
  const [bond, setBond] = useState<string>(point?.bond ?? prefill?.bond ?? '');
  const [details, setDetails] = useState<RecordDetails>({
    storyline: point?.storyline, timing: point?.timing, marker: point?.marker, storyDate: point?.storyDate,
    factType: point?.factType, subject: point?.subject, value: point?.value
  });
  const [factKey, setFactKey] = useState(point?.factKey ?? '');
  const [knowledge, setKnowledge] = useState<KnowledgeState>(point?.knowledge ?? 'Confirmed');
  const [causeId, setCauseId] = useState(point?.causeId ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  const reveal = source ? revealTime(project, source) : -1;
  const characterOptions = data.characters.filter(person => reveal < 0 || revealTime(project, person.source) <= reveal);
  const events = data.points.filter(event => event.kind === 'event' && event.id !== point?.id);
  const isPairKind = kind === 'relationship' || kind === 'interaction';
  const minPeople = kind === 'event' ? 0 : isPairKind ? 2 : 1;

  function savePointForm() {
    if (!source || !title.trim()) {
      setError('Enter a title and choose an exact source line.');
      return;
    }
    const chosenParticipants = isPairKind
      ? [fromCharId, toCharId].filter(id => Boolean(id) && characterOptions.some(person => person.id === id))
      : people.filter(id => characterOptions.some(person => person.id === id));

    if (isPairKind && (chosenParticipants.length !== 2 || chosenParticipants[0] === chosenParticipants[1])) {
      setError('Choose two distinct characters already introduced at this script point.');
      return;
    }

    const fields: RecordDetails = {
      ...details, marker: kind === 'event' || kind === 'arc' ? details.marker : undefined,
      storyline: details.storyline?.trim() || undefined, storyDate: details.storyDate?.trim() || undefined,
      subject: details.factType ? details.subject?.trim() : undefined,
      value: details.factType ? details.value?.trim() : undefined
    };
    try { validateDetails(fields); } catch (error) {
      setError(error instanceof Error ? error.message : 'Review the story fields.');
      return;
    }
    // A projected record can omit a cause outside the current reveal. Preserve that link on edits.
    const priorCause = point && !point.causeId ? getStory(project).draft.points.find(item => item.id === point.id)?.causeId : undefined;
    const ok = save({
      ...point,
      ...fields,
      id: point?.id ?? newId(),
      kind,
      title: title.trim(),
      detail: detail.trim(),
      source,
      storyOrder: Number.isFinite(storyOrder) ? storyOrder : 1,
      participants: chosenParticipants,
      relationship: kind === 'relationship' ? relationship : undefined,
      direction: kind === 'relationship' ? direction : undefined,
      bond: kind === 'relationship' ? (bond.trim() || undefined) : undefined,
      knowledge: kind === 'knowledge' ? knowledge : undefined,
      factKey: kind === 'knowledge' ? factKey.trim() : undefined,
      causeId: kind === 'event' || kind === 'arc' || kind === 'knowledge' ? causeId || priorCause : undefined
    });
    if (ok) close();
  }

  return <StoryDialog
    title={point ? 'Edit story record' : kind === 'relationship' ? 'Set relationship' : kind === 'interaction' ? 'Log interaction' : 'Add story record'}
    subtitle="The script line controls when the audience learns it; story order controls chronology."
    width={680}
    onClose={close}
    onSubmit={savePointForm}
    footer={<HStack gap={2} justify="between" align="center" wrap="wrap" style={{ width: '100%' }}>
      {point && onDelete ? (
        confirmDelete ? (
          <HStack gap={2} align="center">
            <Text type="supporting" size="xsm" style={{ color: 'var(--color-text-error)' }}>Delete from working draft?</Text>
            <Button size="sm" variant="destructive" label="Confirm delete" onClick={() => { onDelete(point.id); close(); }} />
            <Button size="sm" variant="ghost" label="Keep" onClick={() => setConfirmDelete(false)} />
          </HStack>
        ) : (
          <Button size="sm" variant="ghost" icon={<Glyph icon={Trash2} size="xsm" />} label="Delete record" onClick={() => setConfirmDelete(true)} />
        )
      ) : <HStack />}
      <HStack gap={2} justify="end">
        <Button label="Cancel" onClick={close} />
        <Button type="submit" variant="primary" label="Save record" isDisabled={!source || !title.trim()} />
      </HStack>
    </HStack>}
  >
    <VStack gap={3}>
      <Grid columns={{ minWidth: 180, repeat: 'fit' }} gap={3}>
        <Choice
          label="Record type"
          value={kind}
          onChange={value => {
            const nextKind = value as StoryKind;
            setKind(nextKind);
            if ((nextKind === 'relationship' || nextKind === 'interaction') && !fromCharId && people.length) {
              setFromCharId(people[0] ?? '');
              setToCharId(people[1] ?? '');
            }
          }}
          options={STORY_KINDS.map(item => ({ value: item, label: typeLabels[item] }))}
        />
        <NumberInput
          label="Story time order"
          description="Use a lower number for a flashback."
          value={storyOrder}
          onChange={value => setStoryOrder(Number(value) || 0)}
        />
      </Grid>

      {isPairKind && characterOptions.length > 0 && <VStack gap={3}>
        <HStack gap={2} align="end" wrap="wrap">
          <VStack style={{ flex: '1 1 11rem' }}>
            <Choice
              label={kind === 'relationship' && direction === 'directed' ? 'From character' : 'Character A'}
              value={fromCharId}
              onChange={setFromCharId}
              options={[{ value: '', label: 'Choose character…' }, ...characterOptions.map(person => ({ value: person.id, label: person.name }))]}
            />
          </VStack>
          <Button
            size="sm"
            variant="ghost"
            icon={<Glyph icon={ArrowLeftRight} size="xsm" />}
            label="Swap"
            onClick={() => {
              setFromCharId(toCharId);
              setToCharId(fromCharId);
            }}
          />
          <VStack style={{ flex: '1 1 11rem' }}>
            <Choice
              label={kind === 'relationship' && direction === 'directed' ? 'Toward character' : 'Character B'}
              value={toCharId}
              onChange={setToCharId}
              options={[{ value: '', label: 'Choose character…' }, ...characterOptions.map(person => ({ value: person.id, label: person.name }))]}
            />
          </VStack>
        </HStack>

        {kind === 'relationship' && <>
          <VStack gap={1}>
            <Text type="label" color="secondary">Direction</Text>
            <SegmentedControl
              label="Relationship direction"
              size="sm"
              value={direction}
              onChange={value => setDirection(value as RelationshipDirection)}
            >
              <SegmentedControlItem value="mutual" label="Mutual (both ways ↔)" />
              <SegmentedControlItem value="directed" label="One-way / asymmetric (→)" />
            </SegmentedControl>
          </VStack>
          <Grid columns={{ minWidth: 180, repeat: 'fit' }} gap={3}>
            <Choice
              label="Relationship state"
              value={relationship}
              onChange={value => setRelationship(value as RelationshipState)}
              options={RELATIONSHIPS.map(state => ({ value: state, label: state }))}
            />
            <Choice
              label="Relationship type (bond)"
              value={bond}
              onChange={setBond}
              options={[{ value: '', label: 'Select bond type (optional)' }, ...RELATIONSHIP_BONDS.map(item => ({ value: item, label: item }))]}
            />
          </Grid>
        </>}
      </VStack>}

      <TextInput label={kind === 'knowledge' ? 'Fact or open question' : 'Title'} value={title} onChange={setTitle} placeholder={kind === 'relationship' ? 'e.g. Nora trusts Elias with the timetable' : undefined} isRequired />
      <TextArea label="Detail" value={detail} onChange={setDetail} rows={2} />
      <details className="thread-fields">
        <summary>Storyline, timing and continuity</summary>
        <Grid columns={{ minWidth: 185, repeat: 'fit' }} gap={3}>
          <TextInput label="Storyline" value={details.storyline ?? ''} placeholder="e.g. The disappearance"
            onChange={storyline => setDetails({ ...details, storyline })} />
          <TextInput label="Story date" placeholder="YYYY-MM-DD or approximate" value={details.storyDate ?? ''}
            onChange={storyDate => setDetails({ ...details, storyDate })} />
          <Choice label="Chronology" value={details.timing ?? ''}
            options={[{ value: '', label: 'In sequence' }, ...TIMINGS.map(label => ({value:label, label}))]}
            onChange={timing => setDetails({ ...details, timing: (timing || undefined) as RecordDetails['timing'] })} />
          {(kind === 'event' || kind === 'arc') && <Choice label="Story beat" value={details.marker ?? ''}
            options={[{ value: '', label: 'Unmarked' }, ...MARKERS.map(label => ({value:label, label}))]}
            onChange={marker => setDetails({ ...details, marker: (marker || undefined) as RecordDetails['marker'] })} />}
          <Choice label="Continuity fact" value={details.factType ?? ''}
            options={[{ value: '', label: 'None' }, ...FACTS.map(label => ({value:label, label}))]}
            onChange={factType => setDetails({ ...details, factType: (factType || undefined) as RecordDetails['factType'] })} />
          {details.factType && <>
            <TextInput label="Subject" placeholder="e.g. Nora" value={details.subject ?? ''}
              onChange={subject => setDetails({ ...details, subject })} />
            <TextInput label="Recorded value" value={details.value ?? ''}
              onChange={value => setDetails({ ...details, value })} />
          </>}
        </Grid>
      </details>
      <SourceFields project={project} scope={data.scope} value={source} onChange={setSource} />

      {!isPairKind && characterOptions.length > 0 && <CheckboxList
        label={`Characters${minPeople ? ` · Select ${minPeople}` : ''}`}
        density="compact"
        value={people}
        onChange={setPeople}
      >
        {characterOptions.map(person => (
          <CheckboxListItem key={person.id} value={person.id} label={person.name} description={person.role || undefined} />
        ))}
      </CheckboxList>}

      {kind === 'knowledge' && <Grid columns={{ minWidth: 180, repeat: 'fit' }} gap={3}>
        <TextInput label="Shared fact key" value={factKey} onChange={setFactKey} placeholder="e.g. missing-evidence" isRequired />
        <Choice
          label="State of knowledge"
          value={knowledge}
          onChange={value => setKnowledge(value as KnowledgeState)}
          options={KNOWLEDGE.map(state => ({ value: state, label: state }))}
        />
      </Grid>}
      {(kind === 'event' || kind === 'arc' || kind === 'knowledge') && events.length > 0 && <Choice
        label={kind === 'knowledge' ? 'Discovery event' : 'Caused by'}
        value={causeId}
        onChange={setCauseId}
        options={[{ value: '', label: kind === 'knowledge' ? 'No linked discovery' : 'No recorded cause' }, ...events.map(event => ({ value: event.id, label: event.title }))]}
      />}
      <FormError>{error}</FormError>
    </VStack>
  </StoryDialog>;
}

function ScriptScanDialog({ project, structure, draft, asOfId, onImport, close }: {
  project: Project;
  structure: StoryStructure;
  draft: StoryState;
  asOfId?: string;
  onImport: (characters: Character[], points: StoryPoint[]) => boolean;
  close: () => void;
}) {
  const scan = useMemo(() => scanProjectScripts(project, draft, structure.document?.id, asOfId), [asOfId, draft, project, structure.document?.id]);
  const coreCastCues = useMemo(() => {
    if (scan.newCharacters.length <= 16) return scan.newCharacters.map(item => item.cueName);
    const recurring = scan.newCharacters.filter(item => item.speeches >= 2).slice(0, 18);
    return (recurring.length ? recurring : scan.newCharacters.slice(0, 14)).map(item => item.cueName);
  }, [scan.newCharacters]);
  const [chosenChars, setChosenChars] = useState<string[]>(() => coreCastCues);
  const [charFilter, setCharFilter] = useState('');
  const [chosenApps, setChosenApps] = useState<string[]>(() => scan.newAppearances.slice(0, 16).map((_, i) => String(i)));
  const [chosenLinks, setChosenLinks] = useState<string[]>([]);
  const [appearanceLimit, setAppearanceLimit] = useState(30);
  const [importError, setImportError] = useState('');
  const advanced = useAccess().has('intelligence');
  const newCues = new Set(scan.newCharacters.map(item => item.cueName.toLocaleLowerCase('en-GB')));
  const chosenCues = new Set(chosenChars.map(cue => cue.toLocaleLowerCase('en-GB')));
  const availableLinks = advanced ? scan.suggestedLinks.filter(link =>
    [link.aKey, link.bKey].every(key => !newCues.has(key) || chosenCues.has(key))) : [];
  const selectedLinks = availableLinks.filter(link => chosenLinks.includes(link.key));
  const [mapNewCharScenes, setMapNewCharScenes] = useState(true);

  const visibleNewChars = useMemo(() => {
    const needle = charFilter.trim().toLocaleLowerCase('en-GB');
    if (!needle) return scan.newCharacters;
    return scan.newCharacters.filter(item =>
      item.name.toLocaleLowerCase('en-GB').includes(needle)
      || item.suggestedBilling.toLocaleLowerCase('en-GB').includes(needle)
      || item.firstEpisodeLabel.toLocaleLowerCase('en-GB').includes(needle)
    );
  }, [charFilter, scan.newCharacters]);

  function apply() {
    if (chosenChars.length + chosenApps.length + selectedLinks.length === 0) return;
    const newCharacters: Character[] = scan.newCharacters
      .filter(item => chosenChars.includes(item.cueName))
      .map(item => ({
        id: newId(),
        name: item.name,
        role: '',
        billing: item.suggestedBilling,
        status: 'Active',
        motivation: '',
        conflict: '',
        aliases: item.cueName.toLowerCase() !== item.name.toLowerCase() ? [item.cueName] : [],
        source: item.source
      }));

    // Lookup key -> Character ID across both existing and newly created characters
    const idByKey = new Map<string, string>();
    for (const person of [...draft.characters, ...newCharacters]) {
      idByKey.set(person.name.trim().toLocaleLowerCase('en-GB'), person.id);
    }

    const newPoints: StoryPoint[] = scan.newAppearances
      .filter((_, index) => chosenApps.includes(String(index)))
      .map(item => ({
        id: newId(),
        kind: 'appearance',
        title: item.title,
        detail: `${item.characterName} speaks in ${item.sceneHeading}.`,
        participants: [item.characterId],
        source: item.source,
        storyOrder: item.storyOrder
      }));

    // Also map scene appearances for newly imported characters in the same pass so Story Map & Scene Matrix populate immediately.
    if (mapNewCharScenes && newCharacters.length > 0) {
      const followUp = scanProjectScripts(project, { ...draft, scope: draft.scope, characters: [...draft.characters, ...newCharacters] }, structure.document?.id, asOfId);
      const newIds = new Set(newCharacters.map(item => item.id));
      for (const app of followUp.newAppearances.filter(item => newIds.has(item.characterId))) {
        newPoints.push({
          id: newId(),
          kind: 'appearance',
          title: app.title,
          detail: `${app.characterName} speaks in ${app.sceneHeading}.`,
          participants: [app.characterId],
          source: app.source,
          storyOrder: app.storyOrder
        });
      }
    }

    // Shared cues prove presence only. Writers can confirm an interaction here,
    // then assign a relationship explicitly in the network.
    for (const link of selectedLinks) {
      const aId = idByKey.get(link.aKey);
      const bId = idByKey.get(link.bKey);
      if (!aId || !bId || aId === bId) {
        setImportError('Review the selected speakers before confirming an interaction.');
        return;
      }
      newPoints.push({
        id: newId(),
        kind: 'interaction',
        title: link.aName + ' and ' + link.bName + ' interact',
        detail: 'Confirmed by the writer at the cited scene.',
        participants: [aId, bId],
        source: link.source,
        storyOrder: link.storyOrder
      });
    }

    if (onImport(newCharacters, newPoints)) close();
    else setImportError('The script changed or a source is unavailable. No changes were saved. Reopen the scan and review the selections.');
  }

  const totalSelected = chosenChars.length + chosenApps.length + selectedLinks.length;
  const isEmpty = !scan.newCharacters.length && !scan.newAppearances.length && !availableLinks.length;

  return <StoryDialog
    title="Scan scripts for characters & appearances"
    subtitle="Reads speaking cues within the current reveal scope and links imported records to exact lines in your working draft."
    width={720}
    onClose={close}
    onSubmit={!isEmpty && totalSelected > 0 ? apply : undefined}
    footer={isEmpty ? (
      <HStack gap={2} justify="end">
        <Button label="Close" onClick={close} />
      </HStack>
    ) : (
      <HStack gap={3} justify="between" align="center" wrap="wrap" style={{ width: '100%' }}>
        <HStack gap={1.5} align="center">
          <Text type="supporting" color="secondary" size="xsm">Press</Text>
          <Kbd keys="enter" />
          <Text type="supporting" color="secondary" size="xsm">
            to import ({chosenChars.length} cast{selectedLinks.length ? ` · ${selectedLinks.length} links` : ''})
          </Text>
        </HStack>
        <HStack gap={2} align="center">
          <Button label="Cancel" onClick={close} />
          <Button
            type="submit"
            variant="primary"
            icon={<Glyph icon={ScanSearch} />}
            label={`Import ${totalSelected} selection${totalSelected === 1 ? '' : 's'} to draft`}
            isDisabled={totalSelected === 0}
          />
        </HStack>
      </HStack>
    )}
  >
    <FormError>{importError}</FormError>
    {scan.ambiguousCues.length > 0 && <Text>More than one profile matches {scan.ambiguousCues.join(', ')}. Resolve those aliases to map their appearances.</Text>}
    {isEmpty ? (
      <Empty
        title={scan.ambiguousCues.length ? 'No unambiguous additions' : 'Scripts are already in sync'}
        description={scan.ambiguousCues.length ? 'No new records selected.' : `Every speaking character and scene appearance found in your script is already recorded in ${structure.terms.workspaceTitle}.`}
      />
    ) : <VStack gap={4}>
      {scan.newCharacters.length > 0 && <VStack gap={2}>
        <HStack gap={2} justify="between" align="center" wrap="wrap">
          {scan.newCharacters.length > 8 ? (
            <TextInput
              label="Filter speaking characters"
              isLabelHidden
              size="sm"
              type="search"
              placeholder={`Filter ${scan.newCharacters.length} speaking characters…`}
              value={charFilter}
              onChange={setCharFilter}
              width={260}
            />
          ) : (
            <Text type="supporting" color="secondary" size="xsm">
              {chosenChars.length} of {scan.newCharacters.length} selected
            </Text>
          )}
          <HStack gap={1} align="center" wrap="wrap">
            {scan.newCharacters.length > coreCastCues.length && (
              <Button size="sm" variant="ghost" label={`Core cast (${coreCastCues.length})`} onClick={() => setChosenChars(coreCastCues)} />
            )}
            <Button size="sm" variant="ghost" label="Select all" onClick={() => setChosenChars(scan.newCharacters.map(item => item.cueName))} />
            <Button size="sm" variant="ghost" label="Clear" onClick={() => setChosenChars([])} />
          </HStack>
        </HStack>
        <CheckboxList
          label={`Unrecorded speaking characters (${scan.newCharacters.length})`}
          density="compact"
          value={chosenChars}
          onChange={setChosenChars}
        >
          {visibleNewChars.map(item => (
            <CheckboxListItem
              key={item.cueName}
              value={item.cueName}
              label={`${item.name} · ${item.suggestedBilling}`}
              description={`First speaks in ${item.firstEpisodeLabel} · ${item.speeches} speech${item.speeches === 1 ? '' : 'es'} across ${item.scenes} scene${item.scenes === 1 ? '' : 's'}`}
            />
          ))}
        </CheckboxList>
        {visibleNewChars.length === 0 && (
          <Text type="supporting" color="secondary" size="sm">No speaking characters match “{charFilter}”.</Text>
        )}
        <CheckboxInput
          label="Also record scene appearances for imported characters"
          description="Link each profile to the scenes where the character speaks."
          value={mapNewCharScenes}
          onChange={setMapNewCharScenes}
        />
      </VStack>}

      {availableLinks.length > 0 && <CheckboxList
        label={`Confirm interactions in the first shared scene (${availableLinks.length} pairs)`}
        density="compact"
        value={chosenLinks}
        onChange={setChosenLinks}
      >
        {availableLinks.map(item => (
          <CheckboxListItem
            key={item.key}
            value={item.key}
            label={`${item.aName} & ${item.bName}`}
            description={`${item.title} · first linked in ${item.firstSceneLabel}`}
          />
        ))}
      </CheckboxList>}

      {scan.newAppearances.length > 0 && <>
        <CheckboxList
          label={`Unrecorded scene appearances (${scan.newAppearances.length})`}
          density="compact"
          value={chosenApps}
          onChange={setChosenApps}
        >
          {scan.newAppearances.slice(0, appearanceLimit).map((item, idx) => (
            <CheckboxListItem
              key={`${item.characterId}-${idx}`}
              value={String(idx)}
              label={`${item.episodeLabel} · ${item.characterName}`}
              description={item.sceneHeading}
            />
          ))}
        </CheckboxList>
        {appearanceLimit < scan.newAppearances.length &&
          <Button size="sm" label="Show more appearances" onClick={() => setAppearanceLimit(appearanceLimit + 30)} />}
      </>}
    </VStack>}
  </StoryDialog>;
}

/** Dual-axis reveal-order vs. story-time chronology ribbon with explicit fill="none" paths so flashbacks read cleanly. */
function Chronology({ project, structure, events, flags, activeId, onSelect }: {
  project: Project;
  structure: StoryStructure;
  events: StoryPoint[];
  flags: Map<string, string>;
  activeId: string;
  onSelect: (id: string) => void;
}) {
  if (events.length < 2) return null;
  const reveal = sortStory(project, events, 'reveal');
  const story = sortStory(project, events, 'story');
  const epLabel = (point: StoryPoint) => structure.unitCodeOfSource(point.source);
  const x = (index: number) => 36 + index * (928 / (events.length - 1));
  const storyIndex = new Map(story.map((point, index) => [point.id, index]));

  return <Card variant="muted" padding={4}>
    <VStack gap={2}>
      <HStack justify="between" align="center" wrap="wrap">
        <Text type="label" color="secondary">
          Reveal order · {structure.mode === 'episodic' ? 'episode and line' : 'script scene and line'}
        </Text>
        <Text type="supporting" color="secondary" size="xsm">Click any node to highlight its event below</Text>
      </HStack>
      <svg
        viewBox="0 0 1000 132"
        role="img"
        aria-label={`${events.length} events. ${flags.size} revealed out of story order.`}
        style={{ width: '100%', height: '124px', display: 'block' }}
      >
        <line x1="36" x2="964" y1="30" y2="30" stroke="var(--color-border-emphasized)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <line x1="36" x2="964" y1="102" y2="102" stroke="var(--color-border-emphasized)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        {reveal.map((point, index) => {
          const target = storyIndex.get(point.id) ?? index;
          const out = flags.has(point.id);
          const selected = activeId === point.id;
          const x1 = x(index);
          const x2 = x(target);
          const stroke = out ? 'var(--color-warning)' : 'var(--color-accent)';
          return <g
            key={point.id}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelect(selected ? '' : point.id)}
          >
            <title>{`${epLabel(point)} · ${point.title}`}</title>
            <path
              d={`M ${x1} 30 C ${x1} 66, ${x2} 66, ${x2} 102`}
              fill="none"
              stroke={stroke}
              strokeWidth={selected ? 3.6 : out ? 2.6 : 1.6}
              strokeDasharray={out ? '6 3' : undefined}
              opacity={activeId && !selected ? 0.25 : 0.92}
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={x1}
              cy="30"
              r={selected ? 6.5 : 5}
              fill={stroke}
              stroke="var(--color-background-surface)"
              strokeWidth="2"
            />
            <circle
              cx={x2}
              cy="102"
              r={selected ? 6.5 : 5}
              fill={stroke}
              stroke="var(--color-background-surface)"
              strokeWidth="2"
            />
            {events.length <= 12 && (
              <text
                x={x1}
                y="16"
                textAnchor="middle"
                fill={selected ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}
                fontSize="10.5"
                fontWeight={selected || out ? '700' : '500'}
                fontFamily="var(--font-family-body)"
              >
                {epLabel(point)}
              </text>
            )}
          </g>;
        })}
      </svg>
      <HStack gap={2} align="center" wrap="wrap">
        <Text type="label" color="secondary">Story time · chronology</Text>
        {flags.size > 0 && <QuietDotTag dotColor="var(--color-warning)" label="Dashed amber lines cross back in time" />}
      </HStack>
    </VStack>
  </Card>;
}

function ConflictReviewForm({ defaultValue, onSave }: { defaultValue?: string; onSave: (reason: string) => void }) {
  const [reason, setReason] = useState(defaultValue ?? '');
  function submit(event: FormEvent) {
    event.preventDefault();
    if (reason.trim()) onSave(reason.trim());
  }
  return <HStack as="form" gap={2} align="end" wrap="wrap" onSubmit={submit}>
    <TextInput
      label="Exception reason"
      isLabelHidden
      placeholder="Why this is intentional"
      value={reason}
      onChange={setReason}
      isRequired
      width={300}
    />
    <Button type="submit" size="sm" label="Save review" isDisabled={!reason.trim()} />
  </HStack>;
}

interface MatrixTableRow extends Record<string, unknown> {
  id: string;
  row: SceneMatrixRow;
}

interface StageLoadRow extends Record<string, unknown> {
  id: string;
  character: Character;
  totalScenes: number;
  byAct: Array<{ actNumber: number; actLabel: string; scenes: number }>;
}

export function SeriesView({
  project,
  document,
  onProjectChange,
  onOpenSource,
  onStatus,
  readOnly,
  tab,
  onTabChange,
  characterId,
  onCharacterChange,
  storyAsOf, storyScope, onScopeChange,
  onAsOfChange
}: WorkspaceViewProps & {
  /** The story workspace named in the address, e.g. story-map. */
  tab?: string;
  onTabChange?: (tab: string) => void;
  /** Optional deep-linked character dossier id from the route or command palette. */
  characterId?: string;
  onCharacterChange?: (characterId?: string) => void;
  storyScope?: StoryScope;
  onScopeChange?: (scope: StoryScope) => void;
  storyAsOf?: string;
  onAsOfChange?: (asOf: string) => void;
}) {
  const access = useAccess();
  const advanced = access.has('intelligence');
  const structure = useMemo(() => storyStructure(project, document.id), [project, document.id]);
  const units = structure.units;
  const currentUnit = structure.mode === 'episodic'
    ? units.find(item => item.id === document.episodeId) ?? units[0]
    : undefined;
  const [localScope, setLocalScope] = useState<StoryScope>({});
  const filters = onScopeChange ? storyScope : localScope;
  const applyScope = onScopeChange ?? setLocalScope;
  const group = filters?.season ?? currentUnit?.groupNumber ?? 0;
  const exact = filters?.episodeId ?? '';
  const focusedScene = filters?.sceneId;
  const setExact = (unit: string) => applyScope({ season: group, episodeId: unit || undefined });
  const [localAsOf, setLocalAsOf] = useState(currentUnit?.id ?? '');
  const asOf = onAsOfChange ? storyAsOf ?? currentUnit?.id ?? '' : localAsOf;
  const setAsOf = (id: string) => {
    (onAsOfChange ?? setLocalAsOf)(id);
    setExact('');
    setForm(undefined);
    setHighlightedEventId('');
  };
  const [version, setVersion] = useState('');
  const [localView, setLocalView] = useState<View>(() => selectedPane(tab));
  const view = onTabChange ? selectedPane(tab) : localView;
  const setView = (next: View) => {
    setLocalView(next);
    onTabChange?.(STORY_TABS[PANES.indexOf(next)]?.toLowerCase() ?? viewSlug(next));
    setHighlightedEventId('');
  };

  const [focusedPerson, setFocusedPerson] = useState(characterId ?? '');
  const [dossier, setDossierState] = useState(Boolean(characterId));
  const [seenCharacterId, setSeenCharacterId] = useState(characterId);
  if (characterId !== seenCharacterId) {
    setSeenCharacterId(characterId);
    if (characterId) {
      setFocusedPerson(characterId);
      setDossierState(true);
    } else {
      setDossierState(false);
    }
  }
  const setDossier = (open: boolean, nextPersonId?: string) => {
    setDossierState(open);
    if (nextPersonId) setFocusedPerson(nextPersonId);
    onCharacterChange?.(open ? (nextPersonId ?? focusedPerson) : undefined);
  };

  const [dossierPane, setDossierPane] = useState<DossierPane>('Overview');
  const [order, setOrder] = useState<'reveal' | 'story'>('reveal');
  const [highlightedEventId, setHighlightedEventId] = useState('');
  const [form, setForm] = useState<
    | { kind: 'character'; item?: Character }
    | { kind: 'point'; item?: StoryPoint; prefill?: PointPrefill }
    | { kind: 'scan' }
  >();
  const [error, setError] = useState('');

  const store = useMemo(() => getStory(project), [project]);
  const canon = !advanced || version === 'draft' ? undefined : store.canon.find(item => item.id === version) ?? store.canon.at(-1);
  const scope = useMemo(() => ({
    season: group || undefined,
    episodeId: exact || undefined, sceneId: focusedScene,
    asOfId: asOf || undefined,
    documentId: structure.mode === 'script' ? structure.document?.id : undefined
  }), [group, exact, focusedScene, asOf, structure.mode, structure.document?.id]);
  const data = useMemo(() => queryStory(project, canon?.data ?? store.draft, scope), [project, canon?.data, store.draft, scope]);
  const editable = !readOnly && !canon;
  const person = data.characters.find(item => item.id === focusedPerson) ?? data.characters[0];
  const edges = useMemo(() => relationshipStates(project, data.points), [project, data.points]);
  const eventRows = useMemo(() => sortStory(project, data.points.filter(point => point.kind === 'event'), order), [project, data.points, order]);
  const interactions = useMemo(
    () => sortStory(project, data.points.filter(point => point.kind === 'interaction' && point.participants.includes(person?.id ?? '')), 'reveal').reverse(),
    [project, data.points, person?.id]
  );
  const selectPerson = (id: string) => setFocusedPerson(id);
  const setEditPoint = advanced && editable ? (point: StoryPoint) => setForm({ kind: 'point', item: point }) : undefined;
  const setCreatePoint = advanced && editable ? (prefill: PointPrefill) => setForm({ kind: 'point', prefill }) : undefined;
  const displayDossier = dossier && Boolean(person);
  const canonLookup: CanonLookup = useMemo(() => !advanced || canon ? undefined : canonStates(store), [advanced, canon, store]);
  const cutoffIndex = asOf ? units.findIndex(item => item.id === asOf) : units.length - 1;
  const scopeUnits = useMemo(
    () => units.filter(item => (!group || item.groupNumber === group) && (!exact || item.id === exact)),
    [units, group, exact]
  );
  const revealedUnits = useMemo(
    () => scopeUnits.filter(item => units.indexOf(item) <= cutoffIndex),
    [scopeUnits, units, cutoffIndex]
  );
  const flashbackFlags = useMemo(
    () => new Map([...flashbacks(project, data.points)].map(id => [id, 'Revealed out of order'] as const)),
    [project, data.points]
  );
  const conflicts = useMemo(() => continuityConflicts(data.points), [data.points]);
  const analysis = useStoryAnalysis(project, data, revealedUnits, advanced);
  const pending = advanced && !analysis;
  const checks = analysis?.checks ?? [];
  const draftCount = useMemo(
    () => canonLookup ? [...data.points, ...data.characters].filter(item => canonLookup.get(item.id) !== 'approved').length : 0,
    [canonLookup, data]
  );
  const pairSummaryMap = useMemo(
    () => new Map((view === 'Characters' || view === 'Scene matrix' ? analysis?.network.list ?? [] : []).map(item => [item.pairKey, item] as const)),
    [view, analysis]
  );
  const stageReport = useMemo(
    () => advanced && view === 'Arcs and continuity' && project.kind === 'stage' ? stageDoublingAnalysis(project, data, structure.document?.id) : undefined,
    [advanced, view, data, project, structure.document?.id]
  );
  const discovery = useMemo(
    () => (store.draft.characters.length === 0 ? scriptDiscoveryPreview(project, structure.document?.id, scope.asOfId, scope) : undefined),
    [project, scope, store.draft.characters.length, structure.document?.id]
  );

  function change(action: (p: Project) => Project, message: string): boolean {
    try {
      onProjectChange(action);
      setError('');
      onStatus(message);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The story record could not be saved.');
      return false;
    }
  }

  function openDossier(targetId?: string) {
    setDossierPane('Overview');
    setDossier(true, targetId ?? person?.id);
  }

  function exportVisible() {
    // Review reasons are private editorial notes, even when both cited lines are visible.
    const content = { projectId: project.id, scope, canonId: canon?.id, data: asOf ? { ...data, exceptions: [] } : data };
    downloadText(`${fileStem(project.title)}-visible-story.json`, JSON.stringify(content, null, 2), 'application/json');
    onStatus('Visible story records exported.');
  }

  const groupOptions = [
    { value: '0', label: structure.terms.allGroupsLabel },
    ...structure.groups.map(item => ({ value: String(item.number), label: item.label }))
  ];
  const asOfOptions = [
    { value: '', label: structure.terms.asOfAllLabel },
    ...units
      .filter(item => !group || item.groupNumber === group || item.id === asOf)
      .map(item => ({ value: item.id, label: `As of ${item.code}` }))
  ];
  const exactFilterOptions = [
    { value: '', label: structure.terms.exactAllLabel },
    ...units
      .filter((item, index) => (!group || item.groupNumber === group) && (!asOf || index <= units.findIndex(u => u.id === asOf)))
      .map(item => ({ value: item.id, label: `${item.code} · ${item.title}` }))
  ];
  const versionOptions = [
    { value: 'draft', label: 'Working draft' },
    ...store.canon.map(item => ({ value: item.id, label: item.label }))
  ];

  const orderToggle = <SegmentedControl label="Event order" size="sm" value={order} onChange={value => setOrder(value as 'reveal' | 'story')}>
    <SegmentedControlItem value="reveal" label="Reveal order" />
    <SegmentedControlItem value="story" label="Story time" />
  </SegmentedControl>;

  const connectionsCountByChar = useMemo(() => {
    const counts = new Map<string, number>();
    for (const pair of pairSummaryMap.values()) {
      for (const id of [pair.a.id, pair.b.id]) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }, [pairSummaryMap]);

  const matrixRows = useMemo(() => view === 'Scene matrix' ? sceneMatrix(data.points) : [], [view, data.points]);
  const sceneHeadingFor = (row: SceneMatrixRow) => {
    const doc = sourceDocument(project, row.source);
    return doc ? sceneList(doc).find(scene => scene.id === row.source.sceneId)?.heading : undefined;
  };

  const sceneOptions = useMemo(() => {
    if (!exact) return [];
    const visible = storyEvidenceInScope(project, { ...scope, sceneId: undefined });
    return project.documents.filter(doc => structure.mode === 'episodic' ? doc.episodeId === exact : doc.id === structure.document?.id)
      .flatMap(doc => sceneList(doc).filter(scene => visible(sourceFor(project, doc, { sceneId: scene.id })))
        .map(scene => ({ value: scene.id, label: `${scene.number} · ${scene.heading || 'Untitled scene'}` })));
  }, [exact, scope, project, structure]);
  const restricted = Boolean(asOf || group || exact || focusedScene);
  const allowApproval = editable && !restricted && !!(store.draft.points.length || store.draft.characters.length);
  const approvalTip = restricted ? 'Select Writer and all acts or seasons to review and approve the full draft.' : undefined;
  const storyMapView = view === 'Story map' || view === 'Scene matrix';
  const showTab = (next: View) => { setDossier(false); setView(next); };
  const selectedEvent = eventRows.find(point => point.id === highlightedEventId);

  return <VStack gap={5} id="main-content" className="swdr-page studio-story" aria-label={`${structure.terms.workspaceTitle} workspace`}>
    <PageHeader
      title={displayDossier && person ? person.name : structure.terms.workspaceTitle}
      subtitle={displayDossier && person
        ? [person.role, advanced ? 'Character dossier' : 'Character profile'].filter(Boolean).join(' · ')
        : `${canon ? 'Approved canon' : 'Working draft'} · ${project.title}`}
      actions={<HStack gap={2} align="center" wrap="wrap">
        {units.length > 0 && <>
          <SegmentedControl label="Story perspective" size="sm" value={asOf ? 'audience' : 'writer'}
            onChange={value => {
              if (value === 'writer') {
                setAsOf('');
                applyScope({ season: 0 });
              } else setAsOf(currentUnit?.id ?? units[0].id);
            }}>
            <SegmentedControlItem label="Writer" value="writer" />
            <SegmentedControlItem label="Audience" value="audience" />
          </SegmentedControl>
          <Choice label={structure.terms.asOfLabel} isLabelHidden size="sm" width={180}
            value={asOf} onChange={setAsOf} options={asOfOptions}/>
        </>}
        {displayDossier && <Button size="sm" label="All characters" onClick={() => showTab('Characters')} />}
        {displayDossier && advanced && (
          <Button
            size="sm"
            label="Relationship web"
            icon={<Glyph icon={Network} size="xsm" />}
            onClick={() => { setDossier(false); setView('Relationship web'); }}
          />
        )}
      </HStack>}
    />

    {!displayDossier && (
      <TabList value={view === 'Scene matrix' ? 'Story map' : view} onChange={value => setView(value as View)} hasDivider aria-label="Series workspaces">
        {(advanced ? STORY_TABS : STORY_TABS.slice(0, 2)).map((label, index) => {
          const pane = PANES[index];
          return <Tab key={pane} value={pane} label={label} icon={<Glyph icon={PANE_ICONS[pane]} size="sm" />}
            endContent={pane === 'Characters' && data.characters.length > 0 ? <Badge variant="neutral" label={String(data.characters.length)} />
              : pane === 'Arcs and continuity' && conflicts.length > 0 ? <Badge variant="warning" label={String(conflicts.length)} /> : undefined}/>;
        })}
      </TabList>
    )}
    <HStack gap={2} align="center" wrap="wrap" className="story-filters" role="group" aria-label="Story scope">
      {structure.groups.length > 0 && <Choice label={structure.terms.groupLabel} isLabelHidden size="sm" width={138}
        value={String(group)} onChange={value => { applyScope({ season: Number(value) }); setHighlightedEventId(''); }} options={groupOptions} />}
      {units.length > 0 && <Choice label={structure.terms.exactFilterLabel} isLabelHidden size="sm" width={192}
        value={exact} onChange={setExact} options={exactFilterOptions} />}
      {exact && (sceneOptions.length > 1 || focusedScene) && <Choice label="Scene in scope" isLabelHidden size="sm" width={194}
        value={focusedScene ?? ''} onChange={value => applyScope({ season: group, episodeId: exact, sceneId: value || undefined })}
        options={[{ value: '', label: 'All scenes' }, ...sceneOptions]} />}
      {advanced && <Choice label="Canon or draft" isLabelHidden size="sm" width={154}
        value={canon?.id ?? 'draft'} onChange={value => { setVersion(value); setForm(undefined); }} options={versionOptions} />}
      <Button variant="ghost" size="sm" label="Export visible story" icon={<Glyph icon={Download} size="xsm" />} onClick={exportVisible} />
      {advanced && storyMapView && !displayDossier && <Button size="sm" label={view === 'Scene matrix' ? 'Storylines' : 'Scene matrix'}
        onClick={() => setView(view === 'Scene matrix' ? 'Story map' : 'Scene matrix')} />}
    </HStack>
    {editable && <HStack align="center" gap={2} wrap="wrap">
      <Button size="sm" label="Scan scripts" icon={<Glyph icon={ScanSearch} size="xsm" />} onClick={() => setForm({ kind: 'scan' })} />
      <Button size="sm" label={displayDossier ? 'Edit character' : 'Add character'}
        isDisabled={Boolean(scope.asOfId)} tooltip={scope.asOfId ? 'Choose Writer to edit character details.' : undefined}
        icon={<Glyph icon={Plus} size="xsm" />} onClick={() => setForm({ kind: 'character', item: displayDossier ? person : undefined })} />
      {advanced && <>
        <Button size="sm" label="Add record" variant="primary" icon={<Glyph icon={Plus} size="xsm" />} onClick={() => setForm({ kind: 'point' })} />
        <Button size="sm" variant="ghost" label="Approve canon" icon={<Glyph icon={CheckCircle2} size="xsm" />}
          isDisabled={!allowApproval} tooltip={approvalTip}
          onClick={() => { if (allowApproval && change(approveCanon, 'Approved canon snapshot saved.')) setVersion(''); }} />
        {draftCount > 0 && <Text type="supporting" color="secondary">{draftCount} record{draftCount === 1 ? '' : 's'} not yet approved as canon</Text>}
      </>}
    </HStack>}

    {editable && discovery && discovery.speakingRoles > 0 && (
      <Banner
        status="info"
        title={`Found ${discovery.speakingRoles} speaking character${discovery.speakingRoles === 1 ? '' : 's'} across ${discovery.scenes} scene${discovery.scenes === 1 ? '' : 's'} in ${project.title}`}
        description={`${discovery.groups} ${discovery.groups === 1 ? discovery.groupLabel : `${discovery.groupLabel}s`} detected${discovery.sharedPairs ? ` · ${discovery.sharedPairs} shared-scene pair${discovery.sharedPairs === 1 ? '' : 's'}` : ''}${discovery.topNames.length ? ` (${discovery.topNames.join(', ')})` : ''}. Review the lines before adding characters and shared scenes to the draft.`}
        endContent={
          <Button
            variant="primary"
            size="sm"
            label="Scan script & build draft"
            icon={<Glyph icon={ScanSearch} size="xsm" />}
            onClick={() => setForm({ kind: 'scan' })}
          />
        }
      />
    )}

    <FormError>{error}</FormError>

    {form?.kind === 'character' && !scope.asOfId && (
      <CharacterFormDialog
        key={form.item?.id ?? 'new-character'}
        project={project}
        document={document}
        character={form.item}
        close={() => setForm(undefined)}
        onDelete={id => {
          if (change(p => deleteCharacter(p, id), 'Character removed from working draft.')) {
            if (focusedPerson === id) {
              setFocusedPerson('');
              setDossier(false);
            }
          }
        }}
        save={(character, added) => {
          const saved = change(p => saveCharacter(addAssets(p, added), character), 'Character saved.');
          if (saved) setFocusedPerson(character.id);
          return saved;
        }}
      />
    )}

    {advanced && form?.kind === 'point' && (
      <PointFormDialog
        key={form.item?.id ?? `new-${form.prefill?.kind ?? 'record'}-${form.prefill?.participants?.join('-') ?? ''}`}
        project={project}
        document={document}
        data={data}
        point={form.item}
        prefill={form.prefill}
        close={() => setForm(undefined)}
        onDelete={id => { change(p => deleteStoryPoint(p, id), 'Story record deleted from working draft.'); }}
        save={point => change(p => saveStoryPoint(p, point), 'Story record saved.')}
      />
    )}

    {form?.kind === 'scan' && (
      <ScriptScanDialog
        project={project}
        structure={structure}
        draft={data}
        asOfId={scope.asOfId}
        close={() => setForm(undefined)}
        onImport={(newChars, newPoints) => change(currentProject => {
          let next = currentProject;
          for (const character of newChars) next = saveCharacter(next, character);
          for (const point of newPoints) next = saveStoryPoint(next, point);
          return next;
        }, `Imported ${newChars.length + newPoints.length} script records to working draft.`)}
      />
    )}

    {pending && <Text role="status" color="secondary">Checking story evidence…</Text>}
    {!advanced && displayDossier && person ? (
      <CharacterProfile project={project} data={data} person={person} onOpen={onOpenSource} />
    ) : !advanced && view !== 'Overview' && view !== 'Characters' ? (
      <ProPrompt feature="intelligence" />
    ) : pending && (displayDossier || view !== 'Relationship web') ? null : displayDossier && person && analysis ? (
      <CharacterDossier
        network={analysis.network}
        project={project}
        structure={structure}
        person={person}
        data={data}
        states={edges}
        active={dossierPane}
        units={revealedUnits}
        setActive={setDossierPane}
        onOpen={onOpenSource}
        onEdit={setEditPoint}
        onCreatePoint={setCreatePoint}
        onEditCharacter={editable && !scope.asOfId ? () => setForm({ kind: 'character', item: person }) : undefined}
        onSelectPerson={id => { selectPerson(id); openDossier(id); }}
        canon={canonLookup}
      />
    ) : <>
      {!advanced && <HStack><ProPrompt feature="intelligence" compact /></HStack>}
      {view === 'Overview' && <StoryOverview advanced={advanced} project={project} data={data} units={revealedUnits}
        structure={structure} checks={checks} conflicts={conflicts.length} onOpen={onOpenSource} onDossier={openDossier} onTab={setView} />}
      {view === 'Relationship web' && <VStack gap={5}>
        <RelationshipWeb
          network={analysis?.network}
          project={project}
          structure={structure}
          person={person}
          characters={data.characters}
          edges={edges}
          interactions={interactions}
          points={data.points}
          select={selectPerson}
          dossier={openDossier} scope={scope} units={scopeUnits} onAsOfChange={setAsOf}
          onOpen={onOpenSource}
          onEdit={setEditPoint}
          onCreatePoint={setCreatePoint}
          states={canonLookup}
        />
        <MajorEventsTimeline
          project={project}
          structure={structure}
          events={eventRows}
          characters={data.characters}
          order={order}
          onOrderChange={setOrder}
          flashbackFlags={flashbackFlags}
          states={canonLookup}
          onOpen={onOpenSource}
          onEdit={setEditPoint}
          onOpenLedger={() => setView('Event ledger')}
        />
      </VStack>}

      {view === 'Story map' && <VStack gap={5}>
        <StoryLanes project={project} structure={structure} data={data} order="reveal" draftBeats={!canon} onOpen={onOpenSource} onEdit={setEditPoint} />
        <StoryMap
          project={project}
          structure={structure}
          data={data}
          units={scopeUnits}
          cutoff={cutoffIndex}
          onOpen={onOpenSource}
          onEdit={setEditPoint}
          states={canonLookup}
          onDossier={id => { selectPerson(id); openDossier(id); }}
        />
      </VStack>}

      {view === 'Event ledger' && <Pane
        title="Event ledger"
        label="Event ledger"
        description={`${order === 'reveal'
          ? `Ordered by the ${structure.mode === 'episodic' ? 'episode' : 'scene'} and line where the audience learns each event.`
          : 'Ordered by when each event happens in the world of the story.'}${flashbackFlags.size > 0 ? ` ${flashbackFlags.size} event${flashbackFlags.size === 1 ? ' is' : 's are'} revealed out of story order.` : ''}`}
        actions={orderToggle}
        padding={5}
      >
        <StoryLanes key={order} project={project} structure={structure} data={data} order={order} onOpen={onOpenSource} onEdit={setEditPoint} />
        <Chronology
          project={project}
          structure={structure}
          events={eventRows}
          flags={flashbackFlags}
          activeId={highlightedEventId}
          onSelect={setHighlightedEventId}
        />
        <PointRows
          rows={selectedEvent ? [selectedEvent] : eventRows}
          project={project}
          onOpen={onOpenSource}
          onEdit={setEditPoint}
          empty="No events in this view."
          flags={flashbackFlags}
          states={canonLookup}
          people={data.characters}
        />
        {highlightedEventId && <HStack justify="start">
          <Button size="sm" variant="ghost" label="Show all events" onClick={() => setHighlightedEventId('')} />
        </HStack>}
      </Pane>}

      {view === 'Characters' && <CharacterLibrary
        advanced={advanced}
        key={asOf}
        project={project}
        data={data}
        structure={structure}
        canon={canonLookup}
        connections={connectionsCountByChar}
        open={id => { selectPerson(id); openDossier(id); }}
        focus={id => { selectPerson(id); setView('Relationship web'); }}
      />}

      {view === 'Scene matrix' && <Pane
        title="Scene and interaction matrix" label="Scene matrix"
        description={`${matrixRows.length} scene${matrixRows.length === 1 ? '' : 's'} with recorded appearances or interactions`}
        padding={5}
      >
        {matrixRows.length > 0 ? (
          <Table<MatrixTableRow>
            density="balanced"
            hasHover
            idKey="id"
            data={matrixRows.map(row => ({ id: `${row.source.documentId}:${row.source.revisionId}:${row.source.sceneId}`, row }))}
            columns={[
              {
                key: 'source',
                header: 'Scene source',
                width: proportional(2, { minWidth: 185 }),
                renderCell: ({ row }) => {
                  const heading = sceneHeadingFor(row);
                  return <VStack gap={0.5} hAlign="start">
                    <SourceButton project={project} source={row.source} onOpen={onOpenSource} />
                    {heading && <Text type="supporting" color="secondary" size="xsm">{heading}</Text>}
                  </VStack>;
                }
              },
              {
                key: 'appearances',
                header: 'Appearances',
                width: proportional(2, { minWidth: 180 }),
                renderCell: ({ row }) => {
                  const people = row.appearances
                    .map(id => data.characters.find(item => item.id === id))
                    .filter((item): item is Character => Boolean(item));
                  if (!people.length) return <Text color="secondary">—</Text>;
                  return <HStack gap={1.5} align="center" wrap="wrap">
                    {people.map(item => (
                      <HStack key={item.id} gap={1} align="center">
                        <CharacterAvatar project={project} character={item} size={24} decorative />
                        <Link onClick={() => { selectPerson(item.id); openDossier(item.id); }}>
                          <Text size="sm">{item.name}</Text>
                        </Link>
                      </HStack>
                    ))}
                  </HStack>;
                }
              },
              {
                key: 'copresence',
                header: 'Dynamics',
                width: proportional(2, { minWidth: 165 }),
                renderCell: ({ row }) => {
                  if (row.appearances.length < 2) return <Text color="secondary">—</Text>;
                  const badges: Array<{ key: string; label: string; color: ReturnType<typeof relationshipStyle[RelationshipState]['tokenColor']['toString']> }> = [];
                  for (let i = 0; i < row.appearances.length; i += 1) {
                    for (let j = i + 1; j < row.appearances.length; j += 1) {
                      const summary = pairSummaryMap.get(pairKey([row.appearances[i], row.appearances[j]]));
                      const state = summary?.mutual?.relationship ?? summary?.aToB?.relationship ?? summary?.bToA?.relationship;
                      if (summary && state) {
                        badges.push({
                          key: summary.pairKey,
                          label: `${summary.a.name.split(' ')[0]}–${summary.b.name.split(' ')[0]}: ${state}`,
                          color: relationshipStyle[state].stroke
                        });
                      }
                    }
                  }
                  return <VStack gap={1} hAlign="start">
                    <QuietDotTag dotColor="var(--color-accent)" label={`${row.appearances.length} together`} />
                    {badges.slice(0, 2).map(badge => (
                      <QuietDotTag key={badge.key} dotColor={badge.color} label={badge.label} />
                    ))}
                  </VStack>;
                }
              },
              {
                key: 'interactions',
                header: 'Recorded interactions',
                width: proportional(3, { minWidth: 220 }),
                renderCell: ({ row }) => <VStack gap={1.5} hAlign="start">
                  {row.interactions.length > 0 ? row.interactions.map(point => (
                    <VStack key={point.id} gap={0.5} hAlign="start">
                      <Text weight="medium" size="sm">{point.title}</Text>
                      <HStack gap={1.5} align="center">
                        <SourceButton project={project} source={point.source} onOpen={onOpenSource} />
                        {setEditPoint && <Button size="sm" variant="ghost" label="Edit" onClick={() => setEditPoint(point)} />}
                      </HStack>
                    </VStack>
                  )) : <Text color="secondary">—</Text>}
                  {setCreatePoint && row.appearances.length >= 2 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Glyph icon={Plus} size="xsm" />}
                      label="Log interaction"
                      onClick={() => setCreatePoint({
                        kind: 'interaction',
                        participants: row.appearances.slice(0, 2),
                        source: row.source
                      })}
                    />
                  )}
                </VStack>
              }
            ]}
          />
        ) : (
          <Empty
            title="No scene records in this view"
            description="Record appearances or interactions — or run Scan scripts in Working draft — to populate the scene matrix."
          />
        )}
      </Pane>}

      {view === 'Arcs and continuity' && <VStack gap={5}>
        <ReviewPrompts project={project} structure={structure} data={data} onOpen={onOpenSource} onEdit={setEditPoint} />
        <ArcTimeline
          project={project}
          structure={structure}
          data={data}
          units={revealedUnits}
          onOpen={onOpenSource}
          onEdit={setEditPoint}
          onDossier={id => { selectPerson(id); openDossier(id); }}
          states={canonLookup}
        />

        {stageReport && stageReport.loads.length > 0 && (
          <Pane
            title="Stage presence & repertory doubling"
            label="Stage presence and doubling"
            description="Per-act stage time and non-Principal roles that never share a scene."
            padding={5}
          >
            <Split
              ratio={[6, 5]}
              breakpoint={960}
              main={
                <Table<StageLoadRow>
                  density="compact"
                  hasHover
                  idKey="id"
                  data={stageReport.loads.map(row => ({ id: row.character.id, ...row }))}
                  columns={[
                    {
                      key: 'character',
                      header: 'Role',
                      width: proportional(2, { minWidth: 160 }),
                      renderCell: ({ character }) => (
                        <HStack gap={2} align="center">
                          <CharacterAvatar project={project} character={character} size={24} decorative />
                          <VStack gap={0} hAlign="start">
                            <Link onClick={() => { selectPerson(character.id); openDossier(character.id); }}>
                              <Text weight="semibold" size="sm">{character.name}</Text>
                            </Link>
                            {character.billing && <Text type="supporting" color="secondary" size="xsm">{character.billing}</Text>}
                          </VStack>
                        </HStack>
                      )
                    },
                    ...structure.groups.map(act => ({
                      key: `act-${act.number}`,
                      header: act.shortLabel,
                      width: pixel(68),
                      align: 'end' as const,
                      renderCell: ({ byAct }: StageLoadRow) => {
                        const count = byAct.find(item => item.actNumber === act.number)?.scenes ?? 0;
                        return <Text color={count ? 'primary' : 'disabled'}>{count || '—'}</Text>;
                      }
                    })),
                    {
                      key: 'total',
                      header: 'Total',
                      width: pixel(72),
                      align: 'end',
                      renderCell: ({ totalScenes }) => <Text weight="semibold">{totalScenes}</Text>
                    }
                  ]}
                />
              }
              side={
                <VStack gap={3}>
                  <HStack gap={2} align="center" wrap="wrap">
                    <Glyph icon={Theater} size="sm" color="accent" />
                    <Heading level={4}>Doubling candidates</Heading>
                    <QuietDotTag label="Generated · not canon" />
                  </HStack>
                  {stageReport.doublingPairs.length > 0 ? (
                    <VStack as="ul" gap={2} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                      {stageReport.doublingPairs.map(pair => (
                        <VStack as="li" key={`${pair.a.id}-${pair.b.id}`} gap={0} style={{ listStyle: 'none' }}>
                          <Card variant="muted" padding={3}>
                            <VStack gap={1} hAlign="start">
                              <HStack gap={2} align="center" wrap="wrap">
                                <Text weight="semibold" size="sm">{pair.a.name} / {pair.b.name}</Text>
                                <Badge variant="neutral" label={`${pair.combinedScenes} scenes`} />
                              </HStack>
                              <Text type="supporting" color="secondary" size="xsm">{pair.note}</Text>
                            </VStack>
                          </Card>
                        </VStack>
                      ))}
                    </VStack>
                  ) : (
                    <Text type="supporting" color="secondary">
                      Mark ensemble/featured roles and record scene appearances to surface non-overlapping doubling pairs.
                    </Text>
                  )}
                </VStack>
              }
            />
          </Pane>
        )}

        <Split
          ratio={[5, 6]}
          breakpoint={1020}
          main={
            <Pane title="Cause and effect" level={2} padding={5}>
              {eventRows.some(point => point.causeId) ? (
                <VStack as="ul" gap={0} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {eventRows.filter(point => point.causeId).map((point, idx) => {
                    const cause = data.points.find(event => event.id === point.causeId);
                    if (!cause) return null;
                    return <VStack as="li" key={point.id} gap={0} style={{ listStyle: 'none' }}>
                      {idx > 0 && <Divider />}
                      <Item
                        label={<HStack gap={2} align="center" wrap="wrap">
                          <Text color="secondary">{cause.title}</Text>
                          <Glyph icon={ArrowRight} size="xsm" color="accent" />
                          <Text weight="semibold">{point.title}</Text>
                        </HStack>}
                        endContent={<SourceButton project={project} source={point.source} onOpen={onOpenSource} />}
                      />
                    </VStack>;
                  })}
                </VStack>
              ) : (
                <Text type="supporting" color="secondary">No cause-and-effect links in this view.</Text>
              )}
            </Pane>
          }
          side={
            <Pane title="Continuity review" level={2} padding={5}>
              <VStack gap={4}>
                <VStack gap={2}>
                  <Heading level={3}>Conflicts in recorded canon</Heading>
                  {conflicts.length > 0 ? conflicts.map(problem => {
                    const exception = data.exceptions.find(item => item.id === problem.id);
                    return <Card role="article" key={problem.id} variant={exception ? 'muted' : 'orange'} padding={4}>
                      <VStack gap={2}>
                        <HStack gap={2} align="center" justify="between" wrap="wrap">
                          <HStack gap={2} align="center">
                            <Glyph icon={AlertTriangle} color={exception ? 'secondary' : 'warning'} />
                            <Heading level={4}>{problem.title}</Heading>
                          </HStack>
                          {exception && <QuietDotTag dotColor="var(--color-success)" label="Reviewed exception" />}
                        </HStack>
                        {!exception && <Text color="secondary" type="supporting">Compare the sources and story times. Edit a record or mark an intentional exception.</Text>}
                        <VStack gap={1.5}>
                          {problem.records.map(point => (
                            <HStack key={point.id} gap={2} align="center" justify="between" wrap="wrap">
                              <Text type="supporting">{point.value && <strong>{point.value} · </strong>}{sourceText(project, point.source) || point.title}</Text>
                              {setEditPoint && <Button size="sm" variant="ghost" label="Edit record" onClick={() => setEditPoint(point)} />}
                              <SourceButton project={project} source={point.source} onOpen={onOpenSource} />
                            </HStack>
                          ))}
                        </VStack>
                        {exception && !asOf && (
                          <Text type="supporting" color="secondary">
                            <Text as="span" weight="semibold" type="supporting">Reviewed exception</Text> · {exception.reason}
                          </Text>
                        )}
                        {editable && !asOf && (
                          <ConflictReviewForm
                            defaultValue={exception?.reason}
                            onSave={reason => change(p => reviewException(p, problem.id, reason, problem.records.map(point => point.id)), 'Continuity exception reviewed.')}
                          />
                        )}
                      </VStack>
                    </Card>;
                  }) : (
                    <Text type="supporting" color="secondary">No continuity conflicts in this view.</Text>
                  )}
                </VStack>

                <Divider />

                <VStack gap={2}>
                  <HStack gap={2} align="center" wrap="wrap">
                    <Heading level={3}>Suggested checks</Heading>
                    <QuietDotTag label="Generated · not canon" />
                  </HStack>
                  <Text type="supporting" color="secondary">
                    Prompts computed from the records in this view. They never change a record or approved canon.
                  </Text>
                  {checks.length > 0 ? <VStack as="ul" gap={2} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                    {checks.map(check => {
                      const borderTone = check.kind === 'open-thread' || check.kind === 'turnaround' || check.kind === 'act-balance' ? 'var(--color-warning)'
                        : check.kind === 'unseen-turn' || check.kind === 'early-appearance' ? 'var(--color-error)'
                        : check.kind === 'source-changed' ? 'var(--color-accent)'
                        : 'var(--color-border-emphasized)';
                      return <VStack as="li" key={check.id} gap={0} style={{ listStyle: 'none' }}>
                        <Card
                          variant="muted"
                          padding={3}
                          style={{ borderLeft: `3px solid ${borderTone}`, borderStyle: 'dashed', borderLeftStyle: 'solid' }}
                        >
                          <VStack gap={1.5} hAlign="start">
                            <Text weight="semibold" size="sm">{check.title}</Text>
                            <Text type="supporting" color="secondary">{check.detail}</Text>
                            {check.records.length > 0 && <HStack gap={2} wrap="wrap">
                              {check.records.map(point => <SourceButton key={point.id} project={project} source={point.source} onOpen={onOpenSource} />)}
                            </HStack>}
                          </VStack>
                        </Card>
                      </VStack>;
                    })}
                  </VStack> : (
                    <Text type="supporting" color="secondary">No suggested checks in this view.</Text>
                  )}
                </VStack>
              </VStack>
            </Pane>
          }
        />
      </VStack>}
    </>}
  </VStack>;
}
