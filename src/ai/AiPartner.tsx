import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Grid } from '@astryxdesign/core/Grid';
import { Selector } from '@astryxdesign/core/Selector';
import { Heading } from '@astryxdesign/core/Heading';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Database, KeyRound, Link2, LogIn, MessageSquare, Send, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getWritingSettings, platformLabel } from '../writing/commands';
import type { StoryScope } from '../story/series-model';
import type { DocumentModel, Project, WorkspaceViewProps } from '../model';
import { KEY_PROVIDERS, loadKeys, saveKeys, startOpenRouter } from './byok';
import type { KeyProvider, Keys } from './byok';
import { reviewMaterial, type Boundary, type Material } from './context';
import { SPECIALISTS, defaultSpecialist, type Specialist, type AiMode as Mode, type AiBudget } from './specialists';
import { ResponseReview, type Additions } from './ResponseReview';
import { insertReviewedBlocks } from './insert';
import { trainingExamples, trainingJsonl } from './dataset';
import './ai.css';

type Group = 'plan' | 'write';
interface Model { id: string; label: string; provider: string; free: boolean }
interface Turn { role: 'user' | 'assistant'; content: string }
interface EditorCaret { blockId?: string; selection?: string; selectionAnchorId?: string }
interface PendingRequest {
  model: Model;
  mode: Mode;
  prompt: string;
  material: Material;
  document?: DocumentModel;
  specialist: Specialist;
  maxTokens: number;
  history: Turn[];
}

/** Planning helps shape the story; writing works on the pages. */
const MODES: Array<{ id: Mode; group: Group; label: string; hint: string; writes?: boolean; outline?: boolean }> = [
  { id: 'outline', group: 'plan', label: 'Build outline', hint: 'Beats across three acts, ready to add to your Outline.', outline: true },
  { id: 'brainstorm', group: 'plan', label: 'Story ideas', hint: 'Six options for what could happen next, from safe to bold.' },
  { id: 'characters', group: 'plan', label: 'Characters', hint: 'Wants, needs, flaws and arcs for your main characters.' },
  { id: 'plot', group: 'plan', label: 'Fix structure', hint: 'What is sagging or missing, and beats to fix it.' },
  { id: 'logline', group: 'plan', label: 'Loglines', hint: 'Five loglines in different tones.' },
  { id: 'creator', group: 'plan', label: 'Hooks & titles', hint: 'Hooks, titles and tighter beats for a short or YouTube video.' },
  { id: 'continue', group: 'write', label: 'Continue scene', hint: 'Drafts the next half page of this scene in your voice.', writes: true },
  { id: 'dialogue', group: 'write', label: 'Polish dialogue', hint: 'Sharper, more distinct voices with more subtext — select lines first to focus it.', writes: true },
  { id: 'notes', group: 'write', label: 'Scene notes', hint: 'Development notes on the scene you are in, with specific fixes.' },
  { id: 'coverage', group: 'write', label: 'Script coverage', hint: 'A reader’s report on the supplied pages, with strengths, risks and priorities.' },
  { id: 'ask', group: 'write', label: 'Ask anything', hint: 'Ask a question about your story or script.' }
];

const MODEL_KEY = 'swdr-ai-model';

function editorCaret(): EditorCaret {
  const selection = window.getSelection();
  const editorLine = (node: Node | null | undefined) =>
    (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>('.swdr-pm [data-block-id]');
  const focus = editorLine(selection?.focusNode);
  const anchor = editorLine(selection?.anchorNode);
  const selected = !!focus && !!anchor && focus.closest('.swdr-pm') === anchor.closest('.swdr-pm') && !selection?.isCollapsed;
  return { blockId: focus?.dataset.blockId, selection: selected ? selection?.toString() : undefined,
    selectionAnchorId: selected ? anchor?.dataset.blockId : undefined };
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/jsonl' }));
  const anchor = window.document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The AI writing partner: a toolbar button that opens a streaming, project-aware assistant. */
interface AiProps {
  project: Project;
  document?: DocumentModel;
  onDocumentChange?: WorkspaceViewProps['onDocumentChange'];
  onOpenSource?: WorkspaceViewProps['onOpenSource'];
  onStatus: WorkspaceViewProps['onStatus'];
  extraContext?: string;
  storyAsOf?: string;
  storyScope?: StoryScope;
  allowDatasetExport?: boolean;
}
export function AiPartner({ readOnly, mode: initial = 'brainstorm', label = 'AI partner', ...props }: AiProps & {
  readOnly?: boolean; mode?: Mode; label?: string;
}) {
  const [open, setOpen] = useState(false);
  const caret = useRef<EditorCaret>({});
  const key = JSON.stringify([props.project.id, props.document?.id, props.storyScope, props.storyAsOf]);
  return <>
    <button type="button" className="swdr-w-button ai-trigger" onMouseDown={() => { caret.current = editorCaret(); }} onClick={event => {
      if (event.detail === 0) caret.current = editorCaret();
      setOpen(true);
    }}>
      <MessageSquare size={15} aria-hidden="true" /> {label}
    </button>
    {open && <AiDialog key={key} {...props} onDocumentChange={readOnly ? undefined : props.onDocumentChange}
      initial={initial} caret={caret.current} onClose={() => setOpen(false)} />}
  </>;
}

function AiDialog({ project, document, onDocumentChange, onOpenSource, onStatus, initial, caret, extraContext, storyAsOf, storyScope, allowDatasetExport = true, onClose }: AiProps & {
  initial: Mode; caret: EditorCaret; onClose: () => void;
}) {
  const [mode, setMode] = useState<Mode>(initial);
  const [canChooseSpecialist, setCanChooseSpecialist] = useState(false);
  const [specialist, setSpecialist] = useState<Specialist>();
  const [boundary, setBoundary] = useState<Boundary>('story');
  const [maxTokens, setMaxTokens] = useState(2048);
  const [budget, setBudget] = useState<AiBudget>();
  const [answered, setAnswered] = useState<PendingRequest>();
  const [added, setAdded] = useState<Additions>();
  const [prompt, setPrompt] = useState('');
  const [output, setOutput] = useState('');
  const [history, setHistory] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [waited, setWaited] = useState(0);
  const [problem, setProblem] = useState<{ status: number; message: string }>();
  const [models, setModels] = useState<Model[]>();
  const [model, setModel] = useState(() => { try { return localStorage.getItem(MODEL_KEY) ?? ''; } catch { return ''; } });
  const [pending, setPending] = useState<PendingRequest>();
  const [followUp, setFollowUp] = useState('');
  const [keys, setKeys] = useState<Keys>(loadKeys);
  const [accounts, setAccounts] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const review = useRef<HTMLElement>(null);
  const spec = MODES.find(item => item.id === mode)!;
  const selectedModel = models?.find(item => item.id === model);
  const reader = SPECIALISTS.find(item => item.id === (canChooseSpecialist && specialist ? specialist : defaultSpecialist(mode)))!;
  const cents = budget?.perModel[model];
  const exceedsLimit = !!budget && (!budget.dailyCents || cents === undefined || budget.reservedCents + cents > budget.dailyCents);
  const constrained = !!(storyAsOf || storyScope?.asOfId || storyScope?.sceneId || storyScope?.episodeId || storyScope?.season);
  const stale = (request: PendingRequest) => request.document?.blocks !== document?.blocks || request.document?.beats !== document?.beats;

  useEffect(() => {
    let live = true;
    void fetch('/api/team', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'ai-models', keys }) })
      .then(async response => {
        const body = await response.json().catch(() => ({})) as { data?: { models: Model[]; defaultModel?: string; budget?: AiBudget; specialists?: boolean }; error?: string };
        if (!live) return;
        if (!response.ok) { setProblem({ status: response.status, message: body.error ?? 'The AI partner is unavailable.' }); setModels([]); return; }
        setProblem(undefined);
        setCanChooseSpecialist(body.data?.specialists === true);
        setBudget(body.data?.budget);
        setModels(body.data?.models ?? []);
        const list = body.data?.models ?? [];
        setModel(current => list.some(item => item.id === current) ? current : body.data?.defaultModel ?? '');
        if (!body.data?.models.length) { setAccounts(true); setProblem({ status: 503, message: 'No AI model is connected yet. Connect your own account below, or ask the workspace owner to add a provider.' }); }
      })
      .catch(() => { if (live) { setModels([]); setProblem({ status: 0, message: 'The AI partner needs a connection.' }); } });
    return () => { live = false; abort.current?.abort(); };
  }, [keys]);

  useEffect(() => {
    if (!busy) return;
    setWaited(0);
    const started = Date.now();
    const tick = setInterval(() => setWaited(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(tick);
  }, [busy]);

  useEffect(() => { if (pending) review.current?.focus(); }, [pending]);

  function reviewRequest(question?: string) {
    const requestMode = question === undefined ? mode : answered?.mode === 'continue' || answered?.mode === 'dialogue' || answered?.mode === 'outline' ? answered.mode : 'ask';
    const ask = (question ?? prompt).trim();
    if (!selectedModel || abort.current || (requestMode === 'ask' && !ask)) return;
    setPending({
      model: selectedModel, mode: requestMode, prompt: ask,
      specialist: canChooseSpecialist ? reader.id : defaultSpecialist(requestMode), maxTokens, document,
      material: reviewMaterial(project, document, { ...caret, extra: extraContext, storyAsOf, storyScope, boundary, approvedOnly: true }),
      history: question === undefined ? [] : [...history, { role: 'assistant' as const, content: output }].slice(-8)
    });
  }

  async function run(request: PendingRequest) {
    if (abort.current || exceedsLimit || stale(request)) return;
    const { model: approved, history, prompt, material } = request;
    const requestKeys: Keys = {};
    if (approved.id.startsWith('mine-')) {
      const provider = approved.id.slice(5, approved.id.indexOf(':')) as KeyProvider;
      const key = keys[provider];
      if (!key) {
        setPending(undefined);
        setProblem({ status: 400, message: 'Reconnect the selected AI account before sending your request.' });
        return;
      }
      requestKeys[provider] = key;
    }
    setPending(undefined);
    setBusy(true);
    setAnswered(undefined);
    if (budget && cents !== undefined) setBudget({ ...budget, reservedCents: budget.reservedCents + cents });
    setProblem(undefined);
    setOutput('');
    abort.current = new AbortController();
    let text = '';
    try {
      const response = await fetch('/api/team', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, signal: abort.current.signal,
        // Explicit allowlist. Never serialise the pending review, the document or local evidence IDs.
        body: JSON.stringify({ action: 'ai', keys: requestKeys, model: approved.id, mode: request.mode,
          specialist: request.specialist, maxTokens: request.maxTokens, context: material.context, history, prompt })
      });
      if (!response.ok || !response.body || response.headers.get('content-type')?.includes('application/json')) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        setProblem({ status: response.status, message: body.error ?? (response.status === 504 || response.status === 408
          ? 'The model took too long to answer. Try again, or pick a faster model (Flash-Lite, or a free OpenRouter model).'
          : 'The AI partner could not answer. Try again, or pick another model.') });
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        setOutput(text);
      }
      text += decoder.decode();
      if (!text.trim() || text.endsWith('(The AI partner was interrupted. Try again.)')) {
        setProblem({ status: 502, message: 'The response was incomplete. Review a new request to try again.' });
        return;
      }
      setOutput(text);
      setAnswered(request);
      setHistory([...history, { role: 'user', content: history.length ? prompt : [spec.label, prompt].filter(Boolean).join(' — ') }]);
      setFollowUp('');
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setProblem({ status: 0, message: 'The connection dropped. Try again.' });
    } finally {
      abort.current = null;
      setBusy(false);
    }
  }

  function reject() {
    setAnswered(undefined);
    setHistory([]);
    setOutput('');
    setFollowUp('');
  }

  function apply(additions: Additions) {
    if (!onDocumentChange || !document || !answered || stale(answered)) return;
    const { blocks, beats } = additions;
    const anchor = document.blocks.find(block => block.id === caret.blockId);
    if (blocks.length) {
      const result = caret.blockId && !anchor ? 'stale' : insertReviewedBlocks(document.id, blocks, anchor);
      if (result === 'stale') {
        setProblem({ status: 409, message: 'The original passage changed. Review a new request before inserting.' });
        return;
      }
      if (result === 'inserted') {
        onStatus(`${blocks.length} lines inserted. Undo with ${platformLabel(getWritingSettings().bindings.undo.key)}.`);
        onClose();
        return;
      }
    }
    // Outline and AV workspaces do not mount a ProseMirror editor.
    onDocumentChange(current => ({
      ...current,
      blocks: blocks.length ? [...current.blocks, ...blocks] : current.blocks,
      beats: beats.length ? [...current.beats, ...beats] : current.beats
    }));
    setAdded(additions);
    reject();
  }

  function undoAddition() {
    if (!onDocumentChange || !added) return;
    // Never discard material changed by a collaborator after acceptance.
    const same = (a: { id: string }, b: { id: string }) => a.id === b.id && JSON.stringify(a) === JSON.stringify(b);
    onDocumentChange(current => ({
      ...current,
      blocks: added.blocks.length ? current.blocks.filter(block => !added.blocks.some(item => same(block, item))) : current.blocks,
      beats: added.beats.length ? current.beats.filter(beat => !added.beats.some(item => same(beat, item))) : current.beats
    }));
    setAdded(undefined);
  }

  function exportExamples() {
    if (constrained || !allowDatasetExport) return;
    const count = trainingExamples([project]).length;
    if (!count) { onStatus('No scenes have the 25 words needed for a training example.'); return; }
    download(`${project.title || 'swdr'} - training data.jsonl`, trainingJsonl([project]));
    onStatus(`${count} training examples exported locally.`);
  }

  return <Dialog isOpen onOpenChange={value => { if (!value) onClose(); }} width={820}>
    <Layout
      header={<DialogHeader title="AI partner" subtitle={`${project.title} · Review the source material before sharing it.`} onOpenChange={value => { if (!value) onClose(); }} />}
      content={<LayoutContent isScrollable>
        {pending ? <VStack as="section" aria-label="Review AI request" tabIndex={-1} ref={review} gap={3}>
          <Heading level={3}>Review AI request</Heading>
          <Text type="label">{pending.model.provider} · {pending.model.label}</Text>
          <Text type="supporting">{pending.model.id.startsWith('mine-') ? 'Your provider account' : 'Workspace AI account'}</Text>
          <Text type="supporting">{SPECIALISTS.find(item => item.id === pending.specialist)?.label} · {MODES.find(item => item.id === pending.mode)?.label} · up to {pending.maxTokens} output tokens</Text>
          {budget && <Text type="supporting">{cents === undefined ? 'No spending reservation is configured for this model.' :
            `Reserve ${cents}¢ from ${Math.max(0, budget.dailyCents - budget.reservedCents)}¢ remaining today. Provider charges may differ.`}</Text>}
          {exceedsLimit && <Text type="supporting">This request is outside the workspace AI budget.</Text>}
          {stale(pending) && <Text type="supporting">The manuscript changed. Cancel to review the latest version.</Text>}
          {pending.prompt && <Text as="p">{pending.prompt}</Text>}
          {pending.material.context ? <TextArea label="Project context" value={pending.material.context} isReadOnly rows={8} />
            : <Text type="supporting">No project material will be sent.</Text>}
          <Text type="supporting" size="sm">Sending shares this material with the selected provider. Check its retention and training terms before sharing private work.</Text>
          {pending.history.length > 0 && <TextArea label="Conversation history" isReadOnly rows={4}
            value={pending.history.map(turn => `${turn.role === 'user' ? 'You' : 'AI partner'}\n${turn.content}`).join('\n\n')} />}
          <HStack gap={2} justify="end" wrap="wrap">
            <Button label="Cancel" variant="secondary" onClick={() => setPending(undefined)} />
            <Button label="Send to AI" isDisabled={exceedsLimit || stale(pending)} variant="primary" icon={<Send size={14} aria-hidden="true" />} onClick={() => void run(pending)} />
          </HStack>
        </VStack> : <VStack gap={4}>
          <HStack align="end" justify="between" wrap="wrap" gap={2}>
            <HStack className="ai-groups" role="tablist" aria-label="Plan or write">
              {(['plan', 'write'] as const).map(group => <button key={group} disabled={busy} type="button" role="tab" aria-selected={spec.group === group}
                onClick={() => setMode(MODES.find(item => item.group === group)!.id)}>{group === 'plan' ? 'Plan the story' : 'Write the script'}</button>)}
            </HStack>
            {models && models.length > 1 && <label className="ai-model">Model
              <select disabled={busy} value={model} onChange={event => { setModel(event.target.value); try { localStorage.setItem(MODEL_KEY, event.target.value); } catch { /* optional */ } }}>
                {[...new Set(models.map(item => item.provider))].map(provider => <optgroup key={provider} label={provider}>
                  {models.filter(item => item.provider === provider).map(item => <option key={item.id} value={item.id}>{item.label}{item.free ? ' · free' : ''}</option>)}
                </optgroup>)}
              </select></label>}
          </HStack>
          <HStack gap={2} wrap="wrap" className="ai-modes" role="group" aria-label="What do you want help with">
            {MODES.filter(item => item.group === spec.group).map(item => <button disabled={busy} key={item.id} type="button" aria-pressed={mode === item.id} onClick={() => setMode(item.id)}>{item.label}</button>)}
          </HStack>
          <Text type="supporting" size="sm">{spec.hint}</Text>
          <Grid columns={{ minWidth: 190, max: 3, repeat: 'fit' }} gap={3}>
            {canChooseSpecialist ? <Selector label="Specialist" value={reader.id} size="sm" isDisabled={busy}
              options={SPECIALISTS.map(item => ({ label: item.label, value: item.id, description: item.focus }))}
              onChange={value => setSpecialist(value as Specialist)} />
              : <VStack gap={1}><Text type="label">{reader.label}</Text>
                <Text type="supporting" size="sm">Pro lets you choose a different specialist.</Text></VStack>}
            <Selector label="Source material" value={boundary} size="sm" isDisabled={busy}
              options={[
                { value: 'story', label: 'Project in scope' },
                ...(document && document.kind !== 'av' ? [
                  { value: 'pages', label: 'Script in scope', description: 'Up to 50,000 characters through the current scene' },
                  ...(caret.blockId ? [{ value: 'scene', label: 'Current scene only' }] : [])
                ] : []),
                ...(caret.selection ? [{ value: 'selection', label: 'Selection only' }] : []),
                { value: 'none', label: 'No project text' }
              ]} onChange={value => { reject(); setBoundary(value as Boundary); }} />
            <Selector label="Response limit" value={String(maxTokens)} size="sm" isDisabled={busy}
              options={[512, 1024, 2048, 4096, 8192].map(value => ({ label: `${value} tokens`, value: String(value) }))}
              onChange={value => setMaxTokens(Number(value))} />
          </Grid>
          <form className="ai-ask" onSubmit={event => { event.preventDefault(); reviewRequest(); }}>
            <textarea rows={2} value={prompt} onChange={event => setPrompt(event.target.value)} aria-label="Direction for the AI partner"
              placeholder={mode === 'ask' ? 'Ask about your story…' : 'Tell it what you need (optional) — “a twist for act two”, “Nora should lie here”, “funnier”…'}
              onKeyDown={event => { if (!event.nativeEvent.isComposing && event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); reviewRequest(); } }} />
            {busy ? <Button label="Stop" variant="secondary" icon={<Square size={14} aria-hidden="true" />} onClick={() => abort.current?.abort()} />
              : <Button label="Review request" variant="primary" type="submit" isDisabled={!selectedModel || (mode === 'ask' && !prompt.trim())} />}
          </form>
          {problem && <HStack className="ai-problem" gap={3} align="center" role="alert">
            <Text type="supporting">{problem.status === 401 ? 'Sign in to use the AI partner. Writing and local script reports remain available.' : problem.message}</Text>
            {problem.status === 401 && <Button label="Sign in" size="sm" variant="secondary" icon={<LogIn size={14} aria-hidden="true" />} onClick={() => { window.location.hash = '#team'; }} />}
          </HStack>}
          {added && <HStack gap={2} align="center">
            <Text type="supporting">{added.beats.length ? 'Beats added to your outline.' : 'Lines added to your script.'}</Text>
            <Button label="Undo addition" variant="secondary" size="sm" onClick={undoAddition} />
          </HStack>}
          {(answered || busy) && <section className="ai-output" aria-label="AI partner response" aria-busy={busy}>
            {busy && <pre>{output || `Thinking…${waited >= 3 ? ` ${waited}s` : ''}`}</pre>}
            {answered && <>
              <Text type="label">{SPECIALISTS.find(item => item.id === answered.specialist)?.label} · {answered.model.label}</Text>
              {stale(answered) && <Text type="supporting">The manuscript changed. Review a new request before inserting.</Text>}
              <ResponseReview project={project} mode={answered.mode} output={output} material={answered.material}
                hasAnchor={!!caret.blockId} onStatus={onStatus} onReject={reject}
                onSource={onOpenSource && !stale(answered) ? source => { onClose(); onOpenSource(source); } : undefined}
                onApply={document && onDocumentChange && !stale(answered) && (document.kind !== 'av' || answered.mode === 'outline') ? apply : undefined}
                onRetry={selectedModel ? () => reviewRequest() : undefined} />
              <form className="ai-ask ai-follow" onSubmit={event => { event.preventDefault(); reviewRequest(followUp); }}>
                <input aria-label="Follow-up" value={followUp} onChange={event => setFollowUp(event.target.value)}
                  placeholder="Give feedback or ask a follow-up…" />
                <Button label="Review follow-up" size="sm" variant="secondary" type="submit" isDisabled={!selectedModel || !followUp.trim() || stale(answered)} />
              </form>
            </>}
          </section>}
          <details className="ai-accounts" open={accounts} onToggle={event => setAccounts(event.currentTarget.open)}>
            <summary><KeyRound size={14} aria-hidden="true" /> Your AI accounts{Object.keys(keys).length ? ` (${Object.keys(keys).length} connected)` : ''}</summary>
            <p>Your provider applies its API rates and limits to requests made with your key. This browser stores the key and passes it to SWDR for model discovery and requests on that account. ChatGPT plan usage requires OpenAI approval for hosted applications.</p>
            <Button label={keys.openrouter ? 'OpenRouter connected' : 'Connect OpenRouter'} size="sm" variant={keys.openrouter ? 'secondary' : 'primary'} icon={<Link2 size={14} aria-hidden="true" />}
              isDisabled={busy || !!keys.openrouter} onClick={() => void startOpenRouter()} />
            <ul>{KEY_PROVIDERS.map(item => <li key={item.id}>
              <label>{item.label}<input disabled={busy} type="password" autoComplete="off" spellCheck={false} placeholder={item.hint} defaultValue={keys[item.id] ?? ''}
                aria-label={`${item.label} API key`} onBlur={event => {
                  const value = event.target.value.trim();
                  if ((keys[item.id] ?? '') === value) return;
                  const next = { ...keys };
                  if (value) next[item.id as KeyProvider] = value; else delete next[item.id as KeyProvider];
                  saveKeys(next); setKeys(next); setModels(undefined);
                  onStatus(value ? `${item.label} key saved in this browser.` : `${item.label} key removed.`);
                }} /></label>
              <small>{item.where}</small>
            </li>)}</ul>
          </details>
          <footer className="ai-foot">
            <Text type="supporting" size="sm">Requests go to the selected provider only after review.</Text>
            {allowDatasetExport && !constrained && <Button label="Export training data" size="sm" variant="ghost" onClick={exportExamples}
              tooltip="Download examples from this project locally" icon={<Database size={14} aria-hidden="true" />} />}
          </footer>
        </VStack>}
      </LayoutContent>}
    />
  </Dialog>;
}
