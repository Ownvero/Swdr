import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { aiModels, aiProviders, openRouterKey, readAiRequest, readKeys, streamAi, writingModels } from './team-ai';
import { parseBeats } from '../src/ai/beats';
import { trainingExamples } from '../src/ai/dataset';
import { aiContext } from '../src/ai/context';
import { newBlock, newId, sceneList } from '../src/model';
import { withStory } from '../src/story/series-model';
import type { StoryPoint } from '../src/story/series-model';
import { exactSource } from '../src/story/source';
import { createProject } from '../src/workspace/project';

/** A stand-in OpenAI-compatible provider: lists two models and streams an answer as server-sent events. */
async function fakeProvider() {
  const seen: Array<Record<string, unknown>> = [];
  const server = createServer((request, response) => {
    if (request.url === '/v1/auth/keys') {
      let body = '';
      request.on('data', chunk => { body += chunk; });
      request.on('end', () => {
        const sent = JSON.parse(body) as { code: string; code_verifier: string; code_challenge_method: string };
        response.setHeader('Content-Type', 'application/json');
        response.end(JSON.stringify(sent.code === 'good-code-123' && sent.code_challenge_method === 'S256' && sent.code_verifier.length >= 43 ? { key: 'sk-or-user-key-0001' } : { error: 'bad' }));
      });
      return;
    }
    if (request.url === '/v1/models') {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify({ data: [{ id: 'my-voice-lora', pricing: { prompt: '0', completion: '0' } }, { id: 'big-model:paid' }] }));
      return;
    }
    let body = '';
    request.on('data', chunk => { body += chunk; });
    request.on('end', () => {
      seen.push({ ...JSON.parse(body), authorization: request.headers.authorization });
      response.setHeader('Content-Type', 'text/event-stream');
      for (const piece of ['NORA\n', 'I kept ', 'the ticket.']) response.write(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
      response.write(': keep-alive\n\ndata: [DONE]\n\n');
      response.end();
    });
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  return { url: `http://127.0.0.1:${address.port}/v1`, seen, close: () => new Promise<void>(resolve => server.close(() => resolve())) };
}

test('providers switch on by key, and a custom server serves your own fine-tuned model', async t => {
  assert.deepEqual(aiProviders({}), []);
  assert.deepEqual(aiProviders({ Gemini_API_Key: 'AIza-test-key' }).map(item => item.id), ['gemini']);
  assert.deepEqual(aiProviders({ ANTHROPIC_API_KEY: 'k', GROQ_API_KEY: 'g', SWDR_AI_GROQ_MODELS: 'llama-3.3-70b-versatile' }).map(item => [item.id, item.models]),
    [['anthropic', ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5']], ['groq', ['llama-3.3-70b-versatile']]]);
  const fake = await fakeProvider();
  t.after(fake.close);
  const env = { SWDR_AI_CUSTOM_BASE_URL: fake.url, SWDR_AI_CUSTOM_API_KEY: 'secret', SWDR_AI_CUSTOM_LABEL: 'House voice' };
  const listed = await aiModels(env);
  assert.deepEqual(listed.models.map(item => [item.id, item.provider, item.free]), [['custom:my-voice-lora', 'House voice', true], ['custom:big-model:paid', 'House voice', false]]);
  assert.equal(listed.defaultModel, 'custom:my-voice-lora');

  let text = '';
  await streamAi(readAiRequest({ mode: 'continue', model: 'custom:my-voice-lora', context: 'Project: Lamp', prompt: 'darker', maxTokens: 512 }), chunk => { text += chunk; }, undefined, env);
  assert.equal(text, 'NORA\nI kept the ticket.');
  const sent = fake.seen[0] as { model: string; stream: boolean; max_tokens: number; authorization: string; messages: Array<{ role: string; content: string }> };
  assert.equal(sent.model, 'my-voice-lora');
  assert.equal(sent.stream, true);
  assert.equal(sent.authorization, 'Bearer secret');
  assert.equal(sent.max_tokens, 512);
  assert.match(sent.messages[0].content, /writing partner inside SWDR/);
  assert.doesNotMatch(sent.messages[0].content, /Project: Lamp/);
  assert.match(sent.messages.at(-1)!.content, /<project_context>\nProject: Lamp/);
  assert.match(sent.messages.at(-1)!.content, /Continue the scene[\s\S]*Writer's note: darker/);
});

test('requests are validated and need a configured provider', async () => {
  assert.throws(() => readAiRequest({ mode: 'hack' }), /Choose what you want help with/);
  assert.throws(() => readAiRequest({ mode: 'ask', prompt: ' ' }), /Type a question/);
  assert.throws(() => readAiRequest({ mode: 'notes', context: 'x'.repeat(60_001) }), /too long/);
  assert.throws(() => readAiRequest({ mode: 'notes', model: 'bad model!' }), /Choose an AI model/);
  assert.throws(() => readAiRequest({ mode: 'notes' }), /Choose an AI model/);
  await assert.rejects(streamAi(readAiRequest({ mode: 'notes', model: 'openai:gpt' }), () => undefined, undefined, {}), /No AI model is connected yet/);
  await assert.rejects(streamAi(readAiRequest({ mode: 'notes', model: 'openai:gpt' }), () => undefined, undefined, { GROQ_API_KEY: 'g', SWDR_AI_GROQ_MODELS: 'x' }), /not available/);
  await assert.rejects(streamAi(readAiRequest({ mode: 'notes', model: 'groq:excluded' }), () => undefined, undefined, { GROQ_API_KEY: 'g', SWDR_AI_GROQ_MODELS: 'x' }), /not available/);
  await assert.rejects(streamAi(readAiRequest({ mode: 'notes', model: 'mine-groq:x' }), () => undefined, undefined, { GROQ_API_KEY: 'g', SWDR_AI_GROQ_MODELS: 'x' }), /not available/);
});

test("context carries the scene at the cursor, and training data pairs each heading with the writer's real scene", () => {
  const project = createProject('Lamp', 'film', 'A keeper lies to save her crew.');
  const script = project.documents[0];
  const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');
  script.blocks = [newBlock('scene', 'INT. LIGHTHOUSE - NIGHT'), newBlock('action', words(30)), newBlock('character', 'Nora'), newBlock('dialogue', 'Keep it lit.'),
    newBlock('scene', 'EXT. PIER - DAY'), newBlock('action', words(40))];
  const context = aiContext(project, script, { blockId: script.blocks[3].id, selection: 'Keep it lit.' });
  assert.match(context, /Current scene \(where the writer's cursor is\):\nINT\. LIGHTHOUSE - NIGHT[\s\S]*NORA\nKeep it lit\./);
  assert.doesNotMatch(context.split('Current scene')[1].split('Sample')[0], /EXT\. PIER/);
  assert.match(context, /Selected text:\nKeep it lit\./);
  const examples = trainingExamples([project]);
  assert.equal(examples.length, 2);
  assert.match(examples[1].messages[1].content, /Previous scene:[\s\S]*Write the scene that begins: EXT\. PIER - DAY/);
  assert.match(examples[1].messages[2].content, /^EXT\. PIER - DAY/);
});

test('reviewed AI context excludes later scenes, unplaced beats and unscoped story records', () => {
  const project = createProject('Tide', 'series', 'Reveal from a future episode');
  const script = project.documents[0];
  const prior = { id: newId(), season: 1, number: 1, title: 'The bay', synopsis: '' };
  const current = { id: newId(), season: 1, number: 2, title: 'The jetty', synopsis: 'Reveal from later in this episode' };
  const previous = { ...script, id: newId(), episodeId: prior.id, blocks: [newBlock('scene', 'EXT. BAY - DAY')] };
  const unassigned = { ...script, id: newId(), blocks: [newBlock('scene', 'EXT. NEW SET - DAY')] };
  project.episodes = [prior, current];
  script.episodeId = current.id;
  script.blocks = [newBlock('scene', 'EXT. JETTY - DAY'), newBlock('character', 'NORA'), newBlock('dialogue', 'Where is your coat?'),
    newBlock('scene', 'INT. SECRET ROOM - NIGHT'), newBlock('character', 'THE UNKNOWN SPY'), newBlock('dialogue', 'I sold the records.')];
  const [earlyScene, lateScene] = sceneList(script);
  script.beats = [
    { id: newId(), title: 'Find the coat', notes: '', sceneId: earlyScene.id },
    { id: newId(), title: 'Betrays the crew', notes: '', sceneId: lateScene.id },
    { id: newId(), title: 'Unplaced reveal', notes: '' }
  ];
  project.documents.push(previous, unassigned);
  const points: StoryPoint[] = [
    { id: newId(), kind: 'event', title: 'Prior reveal', detail: '', source: exactSource(project, previous, previous.blocks[0].id), participants: [], storyOrder: 1 },
    { id: newId(), kind: 'event', title: 'Current reveal', detail: '', source: exactSource(project, script, script.blocks[2].id), participants: [], storyOrder: 2 },
    { id: newId(), kind: 'event', title: 'Late reveal', detail: '', source: exactSource(project, script, script.blocks[5].id), participants: [], storyOrder: 3 },
    { id: newId(), kind: 'event', title: 'Unassigned reveal', detail: '', source: exactSource(project, unassigned, unassigned.blocks[0].id), participants: [], storyOrder: 4 }
  ];
  const withCanon = withStory(project, { schema: 1, draft: { characters: [], points, exceptions: [] }, canon: [] });
  const early = aiContext(withCanon, script, { blockId: script.blocks[2].id });
  for (const value of ['Find the coat', 'Where is your coat?', 'Prior reveal', 'Current reveal']) assert.ok(early.includes(value), value);
  for (const value of ['future episode', 'later in this episode', 'SECRET ROOM', 'UNKNOWN SPY', 'Betrays the crew', 'Unplaced reveal', 'Late reveal', 'Unassigned reveal']) {
    assert.ok(!early.includes(value), value);
  }
  const late = aiContext(withCanon, script, { blockId: script.blocks[5].id });
  assert.match(late, /Late reveal/);
  assert.match(late, /Betrays the crew/);
  const outsideReveal = aiContext(withCanon, script, { blockId: script.blocks[5].id, storyAsOf: prior.id });
  assert.equal(outsideReveal, `Project: ${withCanon.title} (series)`);
  assert.equal(aiContext(withCanon, script, { blockId: script.blocks[5].id, storyAsOf: current.id }), late);
  const backwardsSelection = aiContext(withCanon, script, { blockId: script.blocks[2].id, selectionAnchorId: script.blocks[5].id, selection: 'I sold the records.' });
  assert.doesNotMatch(backwardsSelection, /I sold the records/);
  assert.doesNotMatch(aiContext(withCanon, unassigned), /Prior reveal|Unassigned reveal/);
});

test("a user's own key runs requests on their account, and OpenRouter sign-in returns their key", async t => {
  const fake = await fakeProvider();
  t.after(fake.close);
  const env = { SWDR_AI_OPENROUTER_BASE_URL: fake.url, GROQ_API_KEY: 'workspace-key', SWDR_AI_GROQ_MODELS: 'llama' };
  assert.throws(() => readKeys({ openai: 'short' }), /That OpenAI key does not look right/);
  assert.deepEqual(readKeys({ openrouter: 'sk-or-user-key-0001', unknown: 'x' }), { openrouter: 'sk-or-user-key-0001' });

  const listed = await aiModels(env, { openrouter: 'sk-or-user-key-0001' });
  assert.equal(listed.defaultModel, 'mine-openrouter:my-voice-lora');
  assert.deepEqual(listed.models.map(item => item.provider), ['OpenRouter (your account)', 'OpenRouter (your account)', 'Groq']);

  let text = '';
  await streamAi(readAiRequest({ mode: 'ask', prompt: 'Who lies?', model: 'mine-openrouter:my-voice-lora', keys: { openrouter: 'sk-or-user-key-0001' } }), chunk => { text += chunk; }, undefined, env);
  assert.equal(text, 'NORA\nI kept the ticket.');
  assert.equal((fake.seen[0] as { authorization: string }).authorization, 'Bearer sk-or-user-key-0001');

  assert.deepEqual(await openRouterKey({ code: 'good-code-123', verifier: 'v'.repeat(64) }, env), { key: 'sk-or-user-key-0001' });
  await assert.rejects(openRouterKey({ code: 'wrong-code-456', verifier: 'v'.repeat(64) }, env), /did not approve/);
  await assert.rejects(openRouterKey({ code: 'x', verifier: 'short' }, env), /could not be completed/);
});

test('Gemini lists only writing models, best first, and outline beats parse', () => {
  const listed = writingModels({ id: 'gemini', label: 'Google Gemini' }, ['gemini-2.5-flash', 'gemini-3.8-flash', 'gemini-3.8-pro', 'gemini-3.1-pro-preview', 'lyria-3.5', 'gemini-robotics-er-2-preview',
    'gemini-3.8-live', 'nano-banana-pro-preview', 'deep-research-preview-04-2026', 'gemini-3.8-flash-lite', 'models/gemini-3.9-flash-preview', 'antigravity-preview-latest', 'gemini-embedding-2'].map(id => ({ id })));
  assert.deepEqual(listed.map(item => item.label), ['Gemini 3.9 Flash (preview)', 'Gemini 3.8 Flash', 'Gemini 3.8 Pro', 'Gemini 3.8 Flash-Lite', 'Gemini 3.1 Pro (preview)', 'Gemini 2.5 Flash']);
  assert.equal(listed[1].id, 'gemini:gemini-3.8-flash');

  assert.deepEqual(parseBeats('I | The last boat | Nora misses the ferry and finds a ticket.\n- II | Lies | She covers for Elias.\nIII: Reckoning | The tide turns.\nBiggest question: who sold the ticket?'), [
    { act: 1, title: 'The last boat', notes: 'Nora misses the ferry and finds a ticket.' },
    { act: 2, title: 'Lies', notes: 'She covers for Elias.' },
    { act: 3, title: 'Reckoning', notes: 'The tide turns.' }
  ]);
});

test('a retired or out-of-credit model never falls through to another model', async t => {
  const seen: string[] = [];
  const server = createServer((request, response) => {
    if (request.url === '/v1/models') { response.end(JSON.stringify({ data: [{ id: 'retired:free' }, { id: 'out-of-credit:free' }, { id: 'working-paid-model' }] })); return; }
    let body = '';
    request.on('data', chunk => { body += chunk; });
    request.on('end', () => {
      const model = JSON.parse(body).model as string;
      seen.push(model);
      if (model === 'out-of-credit:free') { response.statusCode = 429; response.end(JSON.stringify([{ error: { message: 'Your prepayment credits are depleted. Please go to AI Studio.' } }])); return; }
      if (model === 'retired:free') { response.statusCode = 404; response.end(JSON.stringify({ error: { message: 'Provider echoed test-only confidential context' } })); return; }
      response.setHeader('Content-Type', 'text/event-stream');
      response.end(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Plan ready.' } }] })}\n\ndata: [DONE]\n\n`);
    });
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const env = { SWDR_AI_CUSTOM_BASE_URL: `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`, SWDR_AI_CUSTOM_MODELS: 'retired:free,out-of-credit:free,working-paid-model' };
  const unexpectedOutput = () => assert.fail('An unapproved model wrote output');
  await assert.rejects(streamAi(readAiRequest({ mode: 'outline', model: 'custom:retired:free' }), unexpectedOutput, undefined, env), error => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /could not run retired:free/);
    assert.doesNotMatch(error.message, /test-only confidential context/);
    return true;
  });
  await assert.rejects(streamAi(readAiRequest({ mode: 'outline', model: 'custom:out-of-credit:free' }), unexpectedOutput, undefined, env), /no credit or free quota left/);
  assert.deepEqual(seen, ['retired:free', 'out-of-credit:free']);
});

test('a model that thinks too long without writing is stopped without switching models', async t => {
  const server = createServer((request, response) => {
    if (request.url === '/v1/models') { response.end(JSON.stringify({ data: [{ id: 'slow-thinker' }, { id: 'quick-model' }] })); return; }
    let body = '';
    request.on('data', chunk => { body += chunk; });
    request.on('end', () => {
      response.setHeader('Content-Type', 'text/event-stream');
      if (JSON.parse(body).model === 'slow-thinker') { response.write(': thinking\n\n'); return; } // never writes a word
      response.end(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Act one.' } }] })}\n\ndata: [DONE]\n\n`);
    });
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); return new Promise<void>(resolve => server.close(() => resolve())); });
  const env = { SWDR_AI_CUSTOM_BASE_URL: `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`, SWDR_AI_FIRST_TEXT_MS: '300' };
  await assert.rejects(streamAi(readAiRequest({ mode: 'outline', model: 'custom:slow-thinker' }),
    () => assert.fail('An unapproved model wrote output'), undefined, env), /took too long to start answering/);
});

test('truncated or refused streams cannot finish as a reviewable draft', async t => {
  const endings = ['', 'data: {"error":{"message":"private"}}\n\ndata: [DONE]\n\n',
    'data: {"choices":[{"finish_reason":"length"}]}\n\ndata: [DONE]\n\n',
    'data: {"choices":[{"delta":{"refusal":"private"}}]}\n\ndata: [DONE]\n\n',
    'data: {"choices":[{"finish_reason":"stop"}]}'];
  const server = createServer((request, response) => {
    request.resume();
    response.setHeader('Content-Type', 'text/event-stream');
    response.end('data: {"choices":[{"delta":{"content":"Partial draft."}}]}\n\n' + endings.shift());
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const env = { SWDR_AI_CUSTOM_BASE_URL: `http://127.0.0.1:${(server.address() as { port: number }).port}/v1` };
  const request = readAiRequest({ mode: 'continue', model: 'custom:house' });
  const received: string[] = [];
  const run = () => streamAi(request, text => received.push(text), undefined, env);
  for (let i = 0; i < 4; i++) await assert.rejects(run(), /incomplete|declined|length limit/);
  await run();
  assert.deepEqual(received, Array(5).fill('Partial draft.'));
});
