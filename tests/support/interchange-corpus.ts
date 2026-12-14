// Run against the pinned OpenDraft goldens without redistributing scripts or
// making an external request as part of the normal test suite. See docs/interchange.md.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readImport } from '../../src/interchange/intake';
import { exportFdx, exportFountain } from '../../src/interchange/screenplay';
import type { DocumentModel } from '../../src/model';

const directory = process.argv[2];
if (!directory) throw new Error('Specify the OpenDraft exportGolden directory.');
const cases = [
  'av-script', 'dual-dialogue', 'feature', 'feature-no-scene-numbers', 'locked-omitted-scenes',
  'multicam-sitcom', 'radio-play', 'revisions', 'split-speech'
];

function fields(document: DocumentModel) {
  return {
    paper: document.paper, titlePage: document.titlePage, revisions: document.fdxRevisions,
    blocks: document.blocks.map(({ kind, customType, text, sceneNumber, dual, styles, revision, fdxRuns }) =>
      ({ kind, customType, text, sceneNumber, dual, styles, revision, fdxRuns }))
  };
}

let scenes = 0;
for (const extension of ['fdx', 'fountain']) {
  for (const name of extension === 'fdx' ? [...cases, 'comic-numbered', 'podcast-numbered'] : cases) {
    const file = name + '.' + extension;
    const bytes = await readFile(join(directory, file));
    const input = await readImport(file, bytes, 'screenplay');
    assert.equal(input.type, 'script');
    assert.deepEqual(Buffer.from(input.source.dataUrl.split(',')[1], 'base64'), bytes);
    const document = input.conversion.document;
    const exported = extension === 'fdx' ? exportFdx(document) : exportFountain(document);
    const output = await readImport(file, new TextEncoder().encode(exported), 'screenplay');
    assert.equal(output.type, 'script');
    assert.deepEqual(fields(output.conversion.document), fields(document), file);
    if (extension === 'fdx') {
      const sceneNumbers = [...bytes.toString().matchAll(/<Paragraph Type="Scene Heading" Number="([^"]+)"/g)].map(match => match[1]);
      assert.deepEqual(document.blocks.flatMap(block => block.sceneNumber ? [block.sceneNumber] : []), sceneNumbers);
      scenes += sceneNumbers.length;
    }
    if (file === 'dual-dialogue.fdx') assert.equal(document.blocks.filter(block => block.dual).length, 4);
    if (file === 'revisions.fdx') {
      assert.equal(document.fdxRevisions?.settings.ActiveSet, '2');
      assert.equal(document.fdxRevisions?.sets[0].Name, 'Blue Revision');
      assert.equal(document.blocks.filter(block => block.revision === '2').length, 2);
      assert.deepEqual(document.blocks[1].fdxRuns?.map(run => run.id), [undefined, '2']);
    }
    console.log(file, 'retained bytes and round trip passed for', document.blocks.length, 'blocks');
  }
}
assert.equal(scenes, 21);
