import { ProPrompt, useAccess } from '../workspace/access';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { ArrowDown, ArrowUp, BookOpen, GripVertical, Plus, X } from 'lucide-react';
import { newBlock, newDocument, newId, sceneList, sourceFor } from '../model';
import type { Beat, DocumentModel, WorkspaceViewProps } from '../model';
import { PageHeader } from '../shell/PageHeader';
import { isStoryProject, storyWorkspaceTitle } from '../story/story-profile';
import { StoryDrawer } from './StoryDrawer';
import { resolveSource } from '../workspace/project';
import { storyEvidenceInScope } from '../story/series-model';
import type { StoryScope } from '../story/series-model';
import { applyScenePlan, boardBeats, moveCard, scenePlan, setupChoices, storylineColor } from './beat-plan';
import type { Act, BoardBeat } from './beat-plan';

const acts: { id: Act; title: string }[] = [
  { id: 1, title: 'Act I · Setup' },
  { id: 2, title: 'Act II · Pressure' },
  { id: 3, title: 'Act III · Consequence' }
];

interface OutlineProps extends WorkspaceViewProps {
  storyAsOf?: string;
  storyScope?: StoryScope;
  onClearStoryScope?: () => void;
  toolbarEnd?: ReactNode;
  saveLabel?: string;
  /** Called when the writer picks another episode here, so the app can open that episode's document. */
  onSelectDocument?: (documentId: string) => void;
  /** Opens Story / Film / Stage / Series Intelligence (optionally straight into a character dossier). */
  onOpenSeries?: (characterId?: string) => void;
}

export function OutlineView({ project, document, onProjectChange, onStatus, onOpenSource, readOnly: locked, toolbarEnd, onSelectDocument,
  onOpenSeries, storyAsOf, storyScope, onClearStoryScope }: OutlineProps) {
  const [episodeId, setEpisodeState] = useState(document.episodeId ?? '');
  const [shownDocument, setShownDocument] = useState(document.id);
  if (shownDocument !== document.id) {
    // The episode changed elsewhere (the shell's episode switcher or the address bar).
    setShownDocument(document.id);
    setEpisodeState(document.episodeId ?? '');
  }
  function setEpisodeId(id: string) {
    setEpisodeState(id);
    const next = project.documents.find(item => item.episodeId === id && item.kind !== 'av');
    if (next) onSelectDocument?.(next.id);
  }
  const [view, setView] = useState<'board' | 'list' | 'scenes'>('board');
  const [expanded, setExpanded] = useState('');
  const [dragging, setDragging] = useState('');
  const [storyOpen, setStoryOpen] = useState(false);
  const [thread, setThread] = useState('');
  const [review, setReview] = useState<DocumentModel>();
  const choicesId = useId();
  const titles = useRef(new Map<string, HTMLButtonElement>());
  const scoped = Boolean(storyAsOf || storyScope?.sceneId || storyScope?.episodeId || storyScope?.season);
  const revisions = useAccess().has('revisions');
  const readOnly = locked || scoped;
  const episode = project.episodes.find(item => item.id === episodeId);
  const seasons = useMemo(() => [...new Set(project.episodes.map(item => item.season))].sort((a, b) => a - b), [project.episodes]);
  const selected = episode && (episode.id !== document.episodeId || document.kind === 'av')
    ? project.documents.find(item => item.episodeId === episode.id && item.kind !== 'av') : document;
  const allScenes = useMemo(() => selected ? sceneList(selected) : [], [selected]);
  const sceneRows = useMemo(() => {
    if (!selected || !scoped) return allScenes;
    const allowed = storyEvidenceInScope(project, { ...storyScope, documentId: selected.id, asOfId: storyAsOf });
    return allScenes.filter(scene => allowed(sourceFor(project, selected, { sceneId: scene.id })));
  }, [allScenes, project, selected, scoped, storyAsOf, storyScope]);
  const sceneEnds = useMemo(() => new Map(allScenes.map((scene, index) => [scene.id, allScenes[index + 1]?.index])), [allScenes]);
  const scenesById = useMemo(() => new Map(sceneRows.map(item => [item.id, item])), [sceneRows]);
  const beats = useMemo(() => boardBeats(selected?.beats ?? []).filter(beat =>
    !scoped || !storyAsOf && beat.sceneId && scenesById.has(beat.sceneId)), [selected?.beats, scoped, scenesById, storyAsOf]);
  const byId = useMemo(() => new Map(beats.map((beat, index) => [beat.id, { beat, index }])), [beats]);
  const storylines = useMemo(() => [...new Set(beats.flatMap(beat => beat.storyline?.trim() || []))].sort(), [beats]);
  const activeThread = storylines.includes(thread) ? thread : '';
  const plan = useMemo(() => selected && !readOnly ? scenePlan(selected) : undefined, [selected, readOnly]);
  const storyTitle = storyWorkspaceTitle(project.kind);

  function edit(change: (working: DocumentModel) => DocumentModel) {
    if (readOnly || !selected) return;
    onProjectChange(current => ({ ...current, documents: current.documents.map(item => item.id === selected.id ? change(item) : item) }));
  }

  function updateBeat(id: string, patch: Partial<Beat>) {
    edit(current => ({ ...current, beats: current.beats.map(beat => beat.id === id ? { ...beat, ...patch } : beat) }));
  }

  function addBeat(act: Act) {
    const beat: BoardBeat = { id: newId(), title: 'New beat', notes: '', act, storyline: activeThread || undefined };
    edit(current => ({ ...current, beats: boardBeats([...boardBeats(current.beats), beat]) }));
    setExpanded(beat.id);
  }

  function moveBeat(id: string, act: Act, before?: string) {
    edit(current => ({ ...current, beats: moveCard(current.beats, id, act, before) }));
  }

  function focusBeat(id: string) {
    requestAnimationFrame(() => titles.current.get(id)?.focus());
  }

  function moveWithKeyboard(event: KeyboardEvent<HTMLButtonElement>, beat: BoardBeat) {
    if (!event.shiftKey || event.metaKey || event.altKey || event.ctrlKey || event.nativeEvent.isComposing) return;
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') stepBeat(beat, event.key === 'ArrowUp' ? -1 : 1);
    else {
      const target = beat.act + (event.key === 'ArrowLeft' ? -1 : 1);
      if (target >= 1 && target <= 3) moveBeat(beat.id, target as Act);
    }
    focusBeat(beat.id);
  }

  function stepBeat(beat: BoardBeat, offset: -1 | 1) {
    const act = beat.act;
    const peers = beats.filter(item => item.act === act);
    const at = peers.findIndex(item => item.id === beat.id);
    if (at + offset < 0 || at + offset >= peers.length) return;
    const before = offset === -1 ? peers[at - 1].id : peers[at + 2]?.id;
    moveBeat(beat.id, act, before);
  }

  function createScene(beat: BoardBeat) {
    const block = newBlock('scene', 'INT. LOCATION – DAY');
    edit(current => ({
      ...current, blocks: [...current.blocks, block, newBlock('action', beat.notes)],
      beats: current.beats.map(item => item.id === beat.id ? {
        ...item, sceneId: block.sceneId, source: sourceFor(project, current, { sceneId: block.sceneId, blockId: block.id })
      } : item)
    }));
    onStatus('Scene created and linked to the beat.');
  }

  function applyPlan() {
    if (readOnly || !selected || review !== selected) return;
    try {
      onProjectChange(current => applyScenePlan(current, review));
      setReview(undefined);
      onStatus('Scene order updated. The previous script is in version history.');
    } catch (cause) {
      onStatus(cause instanceof Error ? cause.message : 'Review the order again.');
    }
  }

  function openScript(sceneId?: string) {
    if (!selected) return;
    const scene = sceneRows.find(item => item.id === sceneId);
    onOpenSource(sourceFor(project, selected, { sceneId: scene?.id, blockId: scene?.blockId }));
  }

  return <section className="swdr-w-page swdr-outline" aria-label="Episode outline">
    <PageHeader className="swdr-w-pagehead" title={episode ? 'Episode outline' : 'Outline'}
      subtitle={scoped ? 'Story selection' : episode ? `Season ${episode.season} · Episode ${episode.number} · ${episode.title}` : selected?.title || project.title}
      actions={<HStack gap={2} wrap="wrap" align="center" className="swdr-w-tools">
        {!scoped && !!seasons.length && <>
          <select className="swdr-w-button" aria-label="Season" value={episode?.season ?? ''} onChange={event => {
            const wanted = Number(event.target.value);
            const first = project.episodes.filter(item => item.season === wanted).sort((a, b) => a.number - b.number)[0];
            setEpisodeId(first?.id ?? '');
          }}><option value="">Project</option>{seasons.map(season => <option key={season} value={season}>Season {season}</option>)}</select>
          {episode && <select className="swdr-w-button" aria-label="Episode" value={episode.id} onChange={event => setEpisodeId(event.target.value)}>
            {project.episodes.filter(item => item.season === episode.season).sort((a, b) => a.number - b.number).map(item => <option key={item.id} value={item.id}>{item.number}. {item.title}</option>)}
          </select>}
        </>}
        <HStack className="swdr-w-tools" role="group" aria-label="Outline view">
          {([['board', 'Beat board'], ['list', 'List'], ['scenes', 'Scenes']] as const).map(([key, label]) =>
            <button key={key} type="button" className={`swdr-w-button ${key === view ? 'swdr-w-current' : ''}`} aria-pressed={key === view} onClick={() => setView(key)}>{label}</button>)}
        </HStack>
        {isStoryProject(project) && selected && (
          <button
            type="button"
            className={`swdr-w-button ${storyOpen ? 'swdr-w-current' : ''}`}
            aria-pressed={storyOpen}
            onClick={() => setStoryOpen(open => !open)}
          >
            <BookOpen size={15} aria-hidden="true" /> {storyTitle}
          </button>
        )}
        {selected && <button type="button" className="swdr-w-button" onClick={() => openScript()}>Open script</button>}
        {toolbarEnd}
      </HStack>} />
    {scoped && <HStack gap={2} align="center" wrap="wrap">
      <Text type="supporting" color="secondary">{storyAsOf ? 'Draft beats are private. Use Scenes to browse the selected passages.' : 'Only scene links in the current story scope are visible.'}</Text>
      {onClearStoryScope && <Button size="sm" label="Show all beats" onClick={onClearStoryScope} />}
    </HStack>}
    {selected && view !== 'scenes' && <VStack gap={2} style={{ marginBlockEnd: 'var(--spacing-3)' }}>
      <HStack align="center" wrap="wrap" gap={3}>
        <Text type="supporting" color="secondary">{beats.length} {beats.length === 1 ? 'beat' : 'beats'} · {sceneRows.length} {sceneRows.length === 1 ? 'scene' : 'scenes'}</Text>
        {!!storylines.length && <select className="swdr-w-button" aria-label="Filter storyline" value={activeThread}
          style={{ maxWidth: '100%' }} onChange={event => { setExpanded(''); setThread(event.target.value); }}>
          <option value="">All storylines</option>
          {storylines.map(name => <option key={name}>{name}</option>)}
        </select>}
        {!readOnly && !!beats.length && <Text type="supporting" color="secondary">Drag a beat or use Shift + arrow keys to move it.</Text>}
        {plan && (revisions ? <Button size="sm" label="Review scene order" onClick={() => setReview(selected)} /> : <ProPrompt compact feature="revisions" />)}
      </HStack>
      {revisions && review === selected && plan && <VStack gap={2} role="region" aria-label="Proposed scene order" padding={3}
        style={{ background: 'var(--color-background-muted)', borderRadius: 'var(--radius-container)' }}>
        <Text weight="semibold">Proposed scene order</Text>
        <Text type="supporting">{plan.reason ?? 'Only linked scenes will move. Scene numbers assigned by hand will stay with their scenes. A copy of the current draft will be saved.'}</Text>
        <VStack gap={1} style={{ maxHeight: '15rem', overflowY: 'auto' }}>
          {plan.changes.map(({ scene, index }) => <Text key={scene.id} size="sm">
            Position {index + 1} ← Scene {scene.number} · {scene.heading || 'Untitled scene'}
          </Text>)}
        </VStack>
        <HStack gap={2} wrap="wrap">
          {!plan.reason && <Button size="sm" variant="primary" label="Apply scene order" onClick={applyPlan} />}
          <Button size="sm" label="Keep script unchanged" onClick={() => setReview(undefined)} />
        </HStack>
      </VStack>}
    </VStack>}
    {!selected && <VStack className="swdr-w-empty">
      <p>This episode is ready for a script.</p>
      {!readOnly && <button type="button" className="swdr-w-button" onClick={() => {
        const next = newDocument(episode?.title ?? project.title, 'screenplay', episode?.id);
        onProjectChange(current => ({ ...current, documents: [...current.documents, next] }));
        onSelectDocument?.(next.id);
      }}>Create episode script</button>}
    </VStack>}
    {selected && view === 'scenes' && <section className="swdr-scene-cards" aria-label="Scene cards">
      {sceneRows.length ? sceneRows.map(scene => <button type="button" className="swdr-scene-card" key={scene.id} onClick={() => openScript(scene.id)}>
        <small>Scene {scene.number}</small><strong>{scene.heading || 'Untitled scene'}</strong>
        <Text type="supporting">{selected.blocks.slice(scene.index + 1, sceneEnds.get(scene.id)).find(block => block.kind === 'action')?.text ?? ''}</Text>
      </button>) : <VStack className="swdr-w-empty">{scoped ? 'No scenes in this scope.' : 'Create a scene from a beat or write a scene heading.'}</VStack>}
    </section>}
    {selected && view !== 'scenes' && <section aria-label="Beats by act" className={`swdr-beat-board ${view === 'list' ? 'swdr-beat-list' : ''}`}>
      {acts.map(act => <section className="swdr-beat-act" key={act.id} aria-label={act.title} onDragOver={event => event.preventDefault()} onDrop={event => {
        event.preventDefault();
        if (dragging) moveBeat(dragging, act.id);
        setDragging('');
      }}><h2>{act.title}</h2>
        {beats.filter(beat => beat.act === act.id && (!activeThread || beat.storyline?.trim() === activeThread || beat.id === expanded)).map(beat => {
          const link = beat.sceneId ? scenesById.get(beat.sceneId) : undefined;
          const setup = beat.setupBeatId ? byId.get(beat.setupBeatId) : undefined;
          const late = setup && setup.index >= byId.get(beat.id)!.index;
          const savedLink = !scoped && beat.source && beat.source.revisionId !== selected.revisionId
            && resolveSource(project, beat.source) ? beat.source : undefined;
          const editing = expanded === beat.id && !readOnly;
          return <article className="swdr-beat-card" key={beat.id} data-act={act.id} draggable={!readOnly && !editing}
            style={{ opacity: dragging === beat.id ? 0.55 : 1, minWidth: 0 }}
            onDragStart={event => {
              event.dataTransfer.setData('application/x-swdr-beat', beat.id);
              event.dataTransfer.effectAllowed = 'move';
              setDragging(beat.id);
            }} onDragEnd={() => setDragging('')} onDragOver={event => event.preventDefault()} onDrop={event => {
              event.preventDefault();
              event.stopPropagation();
              if (dragging) moveBeat(dragging, act.id, beat.id);
              setDragging('');
            }}>
            {editing ? <>
              <label className="swdr-w-label">Beat title<input autoFocus value={beat.title} onChange={event => updateBeat(beat.id, { title: event.target.value })} /></label>
              <label className="swdr-w-label">Notes<textarea rows={3} value={beat.notes} onChange={event => updateBeat(beat.id, { notes: event.target.value })} /></label>
              <label className="swdr-w-label">Storyline<input list={choicesId} maxLength={120} value={beat.storyline ?? ''}
                placeholder="Name a thread" onChange={event => updateBeat(beat.id, { storyline: event.target.value || undefined })} /></label>
              <datalist id={choicesId}>{storylines.map(name => <option key={name} value={name} />)}</datalist>
              <label className="swdr-w-label">Depends on<select value={beat.setupBeatId ?? ''}
                onChange={event => updateBeat(beat.id, { setupBeatId: event.target.value || undefined })}>
                <option value="">No setup</option>
                {beat.setupBeatId && !setup && <option value={beat.setupBeatId}>Missing setup</option>}
                {setupChoices(beats, beat.id).map(item => <option key={item.id} value={item.id}>{item.title || 'Untitled beat'}</option>)}
              </select></label>
              <label className="swdr-w-label">Linked scene<select value={beat.sceneId ?? ''} onChange={event => {
                const scene = sceneRows.find(item => item.id === event.target.value);
                updateBeat(beat.id, {
                  sceneId: scene?.id,
                  source: scene ? sourceFor(project, selected, { sceneId: scene.id, blockId: scene.blockId }) : undefined
                });
              }}>
                <option value="">Select scene</option>{sceneRows.map(scene => <option key={scene.id} value={scene.id}>{scene.number}. {scene.heading}</option>)}
              </select></label>
              <label className="swdr-w-label">Act<select value={act.id} onChange={event => moveBeat(beat.id, Number(event.target.value) as Act)}>
                {acts.map(option => <option value={option.id} key={option.id}>{option.title}</option>)}
              </select></label>
              <HStack gap={2} wrap="wrap" align="center" className="swdr-w-tools">
                {!link && <button className="swdr-w-button" type="button" onClick={() => createScene(beat)}>Create scene</button>}
                <button type="button" className="swdr-w-quiet" title="Move beat up" aria-label="Move beat up" onClick={() => stepBeat(beat, -1)}><ArrowUp size={15} /></button>
                <button type="button" className="swdr-w-quiet" title="Move beat down" aria-label="Move beat down" onClick={() => stepBeat(beat, 1)}><ArrowDown size={15} /></button>
                <button type="button" className="swdr-w-quiet" aria-label="Delete beat" onClick={() => {
                  edit(current => ({ ...current, beats: boardBeats(current.beats).filter(item => item.id !== beat.id) }));
                  setExpanded('');
                }}><X size={15} /></button>
                <button type="button" className="swdr-w-button" onClick={() => { setExpanded(''); focusBeat(beat.id); }}>Done</button>
              </HStack>
            </> : <>
              {beat.storyline?.trim() && <Text type="supporting" weight="medium" style={{
                borderInlineStart: 'solid var(--spacing-1) ' + storylineColor(beat.storyline),
                paddingInlineStart: 'var(--spacing-2)', overflowWrap: 'anywhere'
              }}>{beat.storyline.trim()}</Text>}
              {readOnly ? <h3>{beat.title || 'Untitled beat'}</h3> : <button className="swdr-beat-edit" type="button"
                ref={element => { if (element) titles.current.set(beat.id, element); else titles.current.delete(beat.id); }}
                aria-keyshortcuts="Shift+ArrowUp Shift+ArrowDown Shift+ArrowLeft Shift+ArrowRight"
                onKeyDown={event => moveWithKeyboard(event, beat)}
                onClick={() => setExpanded(beat.id)}>
                <strong>{beat.title || 'Untitled beat'}</strong><GripVertical size={16} aria-hidden="true" />
              </button>}
              {beat.notes && <p>{beat.notes}</p>}
              {setup && <Text type="supporting" style={late ? { color: 'var(--color-text-error)' } : undefined}>
                {late ? 'Setup comes later' : 'Follows'} · {setup.beat.title || 'Untitled beat'}
              </Text>}
              {!scoped && beat.setupBeatId && !setup && <Text type="supporting" style={{ color: 'var(--color-text-error)' }}>Missing setup · choose another beat</Text>}
              {link && <button type="button" className="swdr-w-link" onClick={() => openScript(link.id)}>Scene {link.number}</button>}
              {!link && beat.sceneId && <Text type="supporting" style={{ color: 'var(--color-text-error)' }}>Scene missing from draft</Text>}
              {savedLink && <button type="button" className="swdr-w-link" onClick={() => onOpenSource(savedLink)}>Linked revision</button>}
            </>}
          </article>;
        })}
        {!readOnly && <button className="swdr-w-quiet swdr-beat-add" type="button" onClick={() => addBeat(act.id)}><Plus size={16} /> Add beat</button>}
      </section>)}
    </section>}
    {storyOpen && isStoryProject(project) && selected && (
      <StoryDrawer
        project={project}
        document={selected}
        docked
        storyAsOf={storyAsOf}
        storyScope={storyScope}
        onOpenSource={onOpenSource}
        onOpenSeries={onOpenSeries}
        onClose={() => setStoryOpen(false)}
      />
    )}
  </section>;
}
