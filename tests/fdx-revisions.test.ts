import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newBlock, newDocument } from '../src/model';
import { createProject } from '../src/workspace/project';
import { exportArchive, importArchive } from '../src/interchange/archive';
import { readImport } from '../src/interchange/intake';
import { decodeFdx, exportFdx } from '../src/interchange/screenplay';
import { exportNotice, retainsFdxExport } from '../src/interchange/export-policy';
import { reviewRevision } from '../src/interchange/reconcile';
import { blocksToDoc, docToBlocks } from '../src/writing/pm/convert';

const mixed = `<FinalDraft>
<PageLayout><PageSize Width="8.27" Height="11.69"/></PageLayout>
<Content>
<Paragraph Type="Scene Heading" Number="7B"><Text>INT. SHED - MORNING</Text></Paragraph>
<Paragraph Type="Action"><Text>Rust. </Text><Text Style="Bold" RevisionID="2">Nails.</Text><Text Style="Bold" RevisionID="3"> Dust.</Text></Paragraph>
</Content>
<Revisions ActiveSet="3" ShowPageColor="Yes">
  <Revision ID="2" Name="Blue &amp; grey" Mark="*" Color="#000000000000"/>
  <Revision ID="3" Name="Pink &quot;set&quot;" PageColor="#6F6FA8A8DCDC" Style=""/>
</Revisions></FinalDraft>`;

test('FDX keeps the original bytes, mixed revision boundaries, names, marks, paper, scene numbers and style intersections', async () => {
  const bytes = new TextEncoder().encode(mixed);
  const result = await readImport('Shed.fdx', bytes, 'screenplay');
  assert.equal(result.type, 'script');
  assert.equal(result.source.dataUrl, 'data:application/xml;base64,' + Buffer.from(bytes).toString('base64'));
  const { document, warnings } = result.conversion;
  assert.match(warnings.join(' '), /Mixed revision/);
  assert.equal(document.paper, 'a4');
  assert.equal(document.blocks[0].sceneNumber, '7B');
  assert.deepEqual(document.blocks[1].fdxRuns, [{ end: 6 }, { end: 12, id: '2' }, { end: 18, id: '3' }]);
  assert.deepEqual(document.blocks[1].styles, [{ from: 6, to: 18, style: 'bold' }]);
  assert.equal(document.fdxRevisions?.settings.ActiveSet, '3');
  const project = createProject('Shed', 'film');
  project.documents = [document];
  project.assets = [result.source];
  const restored = importArchive(exportArchive(project));
  const screenplay = restored.documents[0];
  assert(retainsFdxExport(restored, screenplay));
  const output = exportFdx(screenplay);
  assert.match(output, /<Text>Rust\. <\/Text><Text RevisionID="2" Style="Bold">Nails\.<\/Text><Text RevisionID="3" Style="Bold"> Dust\.<\/Text>/);
  assert.match(output, /Name="Pink &quot;set&quot;"/);
  const again = decodeFdx(output, 'Shed').document;
  assert.deepEqual(again.fdxRevisions, document.fdxRevisions);
  assert.deepEqual(again.blocks[1].fdxRuns, document.blocks[1].fdxRuns);
  assert.deepEqual(again.blocks[1].styles, document.blocks[1].styles);
  again.blocks[1].fdxRuns![2].id = '4';
  assert.equal(reviewRevision(document, again).matches[0].edited, true);
});

test('FDX export recognises editor cue-only dual dialogue and excludes private notes', () => {
  const document = newDocument('Test', 'screenplay');
  document.blocks = [
    { ...newBlock('character', 'ELA'), dual: 'left' }, newBlock('dialogue', 'Look away!'),
    { ...newBlock('character', 'PIP'), dual: 'right' }, newBlock('parenthetical', '(louder)'),
    newBlock('dialogue', 'What?'), newBlock('note', 'Private text')
  ];
  document.blocks = docToBlocks(blocksToDoc(document.blocks), document.blocks);
  const output = exportFdx(document);
  assert.match(output, /<DualDialogue>/);
  assert.doesNotMatch(output, /Private text/);
  assert.match(exportNotice(document, 'fdx'), /private notes/);
  assert.deepEqual(decodeFdx(output, 'Test').document.blocks.map(block => block.dual), ['left', 'left', 'right', 'right', 'right']);
});

test('FDX rejects malformed archived revision data and omits unrecognised XML attributes with a warning', () => {
  const { document, warnings } = decodeFdx(mixed.replace('Name="Blue', 'Other="Untrusted" Name="Blue'), 'Test');
  assert.match(warnings.join(' '), /Additional revision settings/);
  assert.doesNotMatch(exportFdx(document), /Untrusted/);
  const project = createProject('Shed', 'film');
  project.documents = [document];
  Object.assign(document.fdxRevisions!.settings, { 'x="y"><Extra': 'data' });
  assert.throws(() => exportFdx(document), /malformed/);
  assert.throws(() => importArchive(exportArchive(project)), /revision settings/);
  delete document.fdxRevisions;
  document.blocks[1].fdxRuns = [{ end: 2 }, { end: 1 }];
  assert.throws(() => importArchive(exportArchive(project)), /revision ranges/);
});

test('FDX export survives downgrade for imported and historical manuscripts without relabeling other drafts', () => {
  const project = createProject('Test', 'film');
  const document = project.documents[0];
  assert.equal(retainsFdxExport(project, document), false);
  const imported = { ...document, fdxSource: true as const };
  project.snapshots.push({ id: 'past', label: 'Original', kind: 'draft', createdAt: project.createdAt, document: imported });
  assert(retainsFdxExport(project, document));
  assert.equal(retainsFdxExport(project, newDocument('Other', 'screenplay')), false);
  project.snapshots = [];
  project.assets.push({ id: 'source', mime: 'application/xml', name: 'Original.FDX', dataUrl: 'data:application/xml;base64,', addedAt: project.createdAt });
  assert(retainsFdxExport(project, document));
  assert.equal(exportNotice(document, 'swdr'), '');
});
