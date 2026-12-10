import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { newBlock, newDocument, newId, sceneList, sourceFor } from '../src/model';
import { assetUsage } from '../src/workspace/media';
import { assignDocumentEpisode } from '../src/workspace/organize';
import { createProject, issueDocument, resolveSource, restoreDocument } from '../src/workspace/project';
import { exportArchive, importArchive } from '../src/interchange/archive';
import { readImport } from '../src/interchange/intake';
import { exportAvDocx, exportDocx } from '../src/interchange/office';
import { exportPdf } from '../src/interchange/pdf-write';
import { acceptRevision, reviewRevision } from '../src/interchange/reconcile';
import { exportFdx, exportFountain } from '../src/interchange/screenplay';
import { exportAvCsv, exportAvXlsx, exportAvYaml, tableToAv } from '../src/interchange/tabular';
import { getProductionPlan, startProduction } from '../src/production/model';
import { getStory, saveStoryPoint } from '../src/story/series-model';
import { exactSource, sourceText, validSource } from '../src/story/source';
import { lockManuscriptPages, markDetachedPageLocks, paginateDocument, revisionInk } from '../src/writing/layout';
import { timedRows } from '../src/writing/av-timing';
import { onePixelPng, rasterPdf, sampleScreenplay } from './support/fixtures';

const encoder = new TextEncoder();

test('FDX, Fountain and DOCX carry editable screenplay elements and scene numbers', async () => {
  const document = sampleScreenplay();
  const formats = [
    ['fixture.fdx', encoder.encode(exportFdx(document))],
    ['fixture.fountain', encoder.encode(exportFountain(document))],
    ['fixture.docx', exportDocx(document)]
  ] as const;
  for (const [name, bytes] of formats) {
    const imported = await readImport(name, bytes, 'screenplay');
    assert.equal(imported.type, 'script', name);
    const roundTrip = imported.conversion.document;
    assert.equal(roundTrip.titlePage?.title, 'Last Train', name);
    assert.equal(roundTrip.titlePage?.author, 'Fictional Writer', name);
    assert.equal(roundTrip.blocks.find(block => block.kind === 'scene')?.sceneNumber, '12A', name);
    assert.deepEqual(roundTrip.blocks.filter(block => ['scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition'].includes(block.kind))
      .map(({ kind, text }) => ({ kind, text })), document.blocks.map(({ kind, text }) => ({ kind, text })), name);
    assert(imported.source.dataUrl.startsWith('data:'), name);
  }
});

test('PDF stream and MediaBox goldens keep both page sizes and locked revision labels', async () => {
  const document = sampleScreenplay();
  document.blocks.push(...Array.from({ length: 95 }, (_, index) => newBlock('action', `Beat ${index}.`)));
  const locked = lockManuscriptPages(document);
  const a4 = {
    ...document, lockedPages: locked, revisionLabel: 'Blue',
    blocks: [...document.blocks.slice(0, 1), ...Array.from({ length: 50 }, (_, index) => ({
      ...newBlock('action', `Added beat ${index}.`), revision: 'Blue'
    })), ...document.blocks.slice(1)]
  };
  const pdf = exportPdf(a4);
  const source = new TextDecoder().decode(pdf);
  const a4Boxes = [...source.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map(match => [Number(match[1]), Number(match[2])]);
  assert.equal(a4Boxes.length, paginateDocument(a4).pages.length);
  assert(a4Boxes.every(([width, height]) => width === 595.27559 && height === 841.88976));
  assert.match(source, /\/BaseFont \/Courier \/Encoding \/WinAnsiEncoding/);
  assert.match(source, /\/F1 12 Tf/);
  assert.match(source, /\(1A\.\) Tj/);
  const revisedInk = revisionInk('Blue');
  assert(revisedInk);
  const blue = [1, 3, 5].map(offset => Number((parseInt(revisedInk.slice(offset, offset + 2), 16) / 255).toFixed(5))).join(' ');
  assert(source.includes(`/F1 12 Tf ${blue} rg`));
  const letter = sampleScreenplay();
  const letterPdf = exportPdf({ ...letter, paper: 'letter' });
  assert.match(new TextDecoder().decode(letterPdf), /\/MediaBox \[0 0 612 792\]/);
  const imported = await readImport('text-layer.pdf', letterPdf, 'screenplay');
  assert.equal(imported.type, 'script');
  assert(imported.conversion.document.blocks.some(block => block.text.includes('Count the red lamps.')));
});

test('PDF intake distinguishes a scan, mixed text, protected data and an invalid file', async () => {
  await assert.rejects(readImport('scan.pdf', rasterPdf(false), 'screenplay'), /editable text|OCR/i);
  const mixed = await readImport('mixed.pdf', rasterPdf(true), 'screenplay');
  assert.equal(mixed.type, 'script');
  assert.equal(mixed.conversion.sourcePages, 2);
  assert(mixed.conversion.warnings.some(warning => /no extractable text/i.test(warning)));
  const protectedPdf = encoder.encode(new TextDecoder().decode(rasterPdf(false)).replace('/Root 1 0 R', '/Root 1 0 R /Encrypt 9 0 R'));
  await assert.rejects(readImport('protected.pdf', protectedPdf, 'screenplay'), /protected/i);
  await assert.rejects(readImport('broken.pdf', encoder.encode('this is not a PDF'), 'screenplay'), /PDF document/i);
  await assert.rejects(readImport('stale.wdz', encoder.encode('synthetic, unsupported'), 'screenplay'), /No script was found inside this WriterDuet file.*export a Final Draft/i);
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(readImport('cancel.fountain', encoder.encode('INT. ROOM - DAY'), 'screenplay', abort.signal), { name: 'AbortError' });
  const retry = await readImport('cancel.fountain', encoder.encode('INT. ROOM - DAY'), 'screenplay');
  assert.equal(retry.type, 'script');
});

test('maps AV fields through CSV, XLSX, YAML and a two-column DOCX', async () => {
  const rows = [
    { id: newId(), video: 'Pan across the room.', audio: 'LIVE: Presenting from the platform.', durationSeconds: 15, cueSeconds: 0 },
    { id: newId(), video: 'Cut to the map.', audio: 'Voiceover with comma, and a quote “here”.', durationSeconds: 45, cueSeconds: 15 }
  ];
  for (const [name, bytes] of [
    ['timing.csv', encoder.encode(exportAvCsv(rows))],
    ['timing.xlsx', exportAvXlsx(rows)],
    ['timing.yaml', encoder.encode(exportAvYaml(rows))],
    ['timing.docx', exportAvDocx(rows, 'letter')]
  ] as const) {
    const imported = await readImport(name, bytes, 'av');
    assert.equal(imported.type, 'av', name);
    const conversion = tableToAv(imported.table, imported.title).document;
    assert.deepEqual(conversion.avRows.map(row => [row.video, row.audio]), rows.map(row => [row.video, row.audio]), name);
    if (!name.endsWith('.docx')) assert.equal(timedRows(conversion.avRows).durationSeconds, 60, name);
  }
});

test('archive restores an asset, revision and exact source link into a blank workspace', async () => {
  const project = createProject('Wide Awake', 'film');
  const document = sampleScreenplay();
  project.documents = [document];
  const asset = { id: newId(), name: 'storyboard.png', mime: 'image/png', dataUrl: `data:image/png;base64,${onePixelPng}`, addedAt: new Date().toISOString() };
  project.assets = [asset];
  const issued = issueDocument(project, document.id, 'Shooting draft');
  const reference = sourceFor(issued.project, issued.snapshot.document, { sceneId: sceneList(document)[0].id, blockId: document.blocks[4].id });
  issued.project.modules = { test: { source: reference, assetId: asset.id } };
  const restored = importArchive(exportArchive(issued.project));
  assert.equal(restored.id, project.id);
  assert.equal(restored.assets[0].dataUrl, asset.dataUrl);
  assert.deepEqual(restored.modules.test, JSON.parse(JSON.stringify(issued.project.modules.test)));
  assert.deepEqual(restored.snapshots[0].document.blocks, issued.snapshot.document.blocks);
  assert.equal(resolveSource(restored, reference)?.blocks.find(block => block.id === reference.blockId)?.text, 'Count the red lamps.');
});

test('archive round-trips deleted lock anchors without changing the issued script or working pagination', () => {
  const project = createProject('Breakwater', 'film');
  const script = sampleScreenplay();
  const tail = Array.from({ length: 95 }, (_, index) => newBlock('action', `Beat ${index}.`));
  script.blocks = [...script.blocks, ...tail];
  script.lockedPages = lockManuscriptPages(script);
  const secondPage = script.lockedPages.find(page => page.label === '2');
  assert(secondPage);
  project.documents = [script];
  const issued = issueDocument(project, script.id, 'Blue Issue');
  const working = issued.project.documents[0];
  working.blocks = working.blocks.filter(block => block.id !== secondPage.firstBlockId);

  const restored = importArchive(exportArchive(issued.project));
  assert.deepEqual(restored.documents[0].lockedPages, script.lockedPages);
  assert.deepEqual(paginateDocument(restored.documents[0]), paginateDocument(working));
  assert.deepEqual(restored.snapshots[0].document.blocks, script.blocks);
  assert.deepEqual(restored.snapshots[0].document.lockedPages, script.lockedPages);

  working.lockedPages = [{ label: '2', firstBlockId: '../invalid' }];
  assert.throws(() => importArchive(exportArchive(issued.project)), /invalid identifier/);
});

test('a lock detached by an editor deletion can travel without a preceding revision', () => {
  const project = createProject('Breakwater', 'film');
  const script = sampleScreenplay();
  const pages = lockManuscriptPages(script);
  const anchor = pages[0];
  assert(anchor);
  const blocks = script.blocks.filter(block => block.id !== anchor.firstBlockId);
  project.documents = [{ ...script, blocks, lockedPages: markDetachedPageLocks(pages, blocks) }];

  const [restored] = importArchive(exportArchive(project)).documents;
  assert.deepEqual(restored.lockedPages?.[0], { ...anchor, detached: true });
  assert.deepEqual(markDetachedPageLocks(restored.lockedPages, script.blocks), pages);
});

test('archive retains a source for an episode removed from the active script list', () => {
  const project = createProject('Breakwater', 'series');
  const [script] = project.documents;
  script.blocks = [newBlock('scene', 'EXT. FERRY - NIGHT'), newBlock('action', 'The ferry approaches.')];
  const issued = issueDocument(project, script.id, 'Episode 1 issue');
  const reference = exactSource(issued.project, issued.snapshot.document, script.blocks[1].id);
  const withStory = saveStoryPoint(issued.project, {
    id: newId(), kind: 'event', title: 'Ferry approaches', detail: '', participants: [], source: reference, storyOrder: 1
  });
  const inProduction = startProduction(withStory, script.id, issued.snapshot.id);
  const detached = assignDocumentEpisode(inProduction, script.id, null);
  assert.deepEqual(detached.episodes, []);

  const restored = importArchive(exportArchive(detached));
  assert.equal(restored.documents[0].episodeId, undefined);
  const storySource = getStory(restored).draft.points[0]?.source;
  assert.deepEqual(storySource, reference);
  assert(storySource && validSource(restored, storySource, true));
  assert.equal(sourceText(restored, storySource), 'The ferry approaches.');
  const productionSource = getProductionPlan(restored, script.id)?.scenes[0].source;
  assert(productionSource);
  assert.equal(resolveSource(restored, productionSource)?.blocks[1].text, 'The ferry approaches.');
  const newDraft = restoreDocument(restored, issued.snapshot.id);
  assert.equal(newDraft.documents[0].episodeId, undefined);
  assert.equal(resolveSource(newDraft, reference)?.blocks[1].text, 'The ferry approaches.');
  assert.doesNotThrow(() => importArchive(exportArchive(newDraft)));

  newDraft.documents[0].episodeId = script.episodeId;
  assert.throws(() => importArchive(exportArchive(newDraft)), /document links to a missing episode/);
});

test('media referenced only by an issued AV script stays in use and travels with the archive', () => {
  const project = createProject('The Dock', 'commercial');
  const [script] = project.documents;
  const asset = { id: newId(), name: 'shot.png', mime: 'image/png', dataUrl: `data:image/png;base64,${onePixelPng}`, addedAt: project.createdAt };
  project.assets = [asset];
  script.avRows[0].storyboardAssetId = asset.id;
  const issued = issueDocument(project, script.id, 'Client issue');
  issued.project.documents[0].avRows = [{ ...script.avRows[0], storyboardAssetId: undefined }];

  assert.deepEqual(assetUsage(issued.project).get(asset.id), ['Revision history · Client issue']);
  const restored = importArchive(exportArchive(issued.project));
  assert.equal(restored.assets[0].dataUrl, asset.dataUrl);
  assert.equal(restored.snapshots[0].document.avRows[0].storyboardAssetId, asset.id);
  assert.throws(() => importArchive(exportArchive({ ...issued.project, assets: [] })), /storyboard links to a missing asset/);
});

test('reimport previews added, omitted, moved and edited scenes while retaining approved identifiers', () => {
  const previous = newDocument('Harbour', 'screenplay');
  previous.blocks = [
    newBlock('scene', 'INT. OFFICE - DAY'), newBlock('action', 'A report lands on the desk.'),
    newBlock('scene', 'EXT. PAVEMENT - NIGHT'), newBlock('action', 'In the rain.'),
    newBlock('scene', 'EXT. HARBOUR - DAY'), newBlock('action', 'Wind from the North.')
  ];
  const incoming = newDocument('Harbour', 'screenplay');
  incoming.blocks = [
    newBlock('scene', 'EXT. HARBOUR - DAY'), newBlock('action', 'Wind from the West.'),
    newBlock('scene', 'INT. OFFICE - DAY'), newBlock('action', 'A report lands on the desk.'),
    newBlock('scene', 'INT. RECORD STORE - NIGHT'), newBlock('action', 'Someone turns the key.')
  ];
  const preview = reviewRevision(previous, incoming);
  assert.equal(preview.omitted[0]?.heading, 'EXT. PAVEMENT - NIGHT');
  assert(preview.matches.some(match => match.moved));
  assert(preview.matches.some(match => match.edited && match.incoming.heading === 'EXT. HARBOUR - DAY'));
  assert(preview.matches.some(match => match.outcome === 'added'));
  const accepted = acceptRevision(previous, incoming, preview);
  assert.equal(accepted.id, previous.id);
  assert.notEqual(accepted.revisionId, previous.revisionId);
  assert.equal(sceneList(accepted)[0].id, sceneList(previous)[2].id);
  assert.equal(accepted.blocks[1].id, previous.blocks[5].id);
  assert.equal(accepted.blocks[1].text, 'Wind from the West.');
});
