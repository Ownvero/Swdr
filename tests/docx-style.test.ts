import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newBlock, newDocument } from '../src/model';
import { decodeDocx, exportDocx } from '../src/interchange/office';
import { pack, requiredText, unpack } from '../src/interchange/container';

test('DOCX carries intersecting emphasis, blank blocks, Unicode and numbered scenes', () => {
  const script = newDocument('Light', 'screenplay');
  script.blocks = [
    { ...newBlock('scene', 'INT. BUS - DAY'), sceneNumber: '7A', styles: [{ from: 0, to: 4, style: 'bold' }] },
    newBlock('action', ''),
    { ...newBlock('action', 'Anaïs listens.\nΤέλος.'), styles: [
      { from: 0, to: 5, style: 'bold' }, { from: 3, to: 13, style: 'italic' }, { from: 15, to: 20, style: 'underline' }
    ] }
  ];
  const bytes = exportDocx(script);
  const xml = requiredText(unpack(bytes), 'word/document.xml');
  assert.match(xml, /<w:b\/><w:i\/>/);
  assert.match(xml, /<w:u w:val="single"\/>/);
  const result = decodeDocx(bytes, script.title, false);
  assert('document' in result);
  const fields = (blocks: typeof script.blocks) => blocks.map(({ text, styles, sceneNumber, kind }) => ({ text, styles, sceneNumber, kind }));
  assert.deepEqual(fields(result.document.blocks), fields(script.blocks));
});

test('DOCX disabled emphasis and tracked changes are handled explicitly', () => {
  const bytes = pack({ 'word/document.xml': '<w:document><w:body><w:p><w:pPr><w:pStyle w:val="Action"/></w:pPr>' +
    '<w:r><w:rPr><w:b w:val="0"/><w:i/><w:u w:val="none"/></w:rPr><w:t>Stop</w:t></w:r>' +
    '<w:del><w:r><w:t>now</w:t></w:r></w:del><w:ins><w:r><w:t>.</w:t></w:r></w:ins></w:p></w:body></w:document>' });
  const result = decodeDocx(bytes, 'Edited', false);
  assert('document' in result);
  assert.equal(result.document.blocks[0].text, 'Stop.');
  assert.deepEqual(result.document.blocks[0].styles, [{ from: 0, to: 4, style: 'italic' }]);
  assert.match(result.warnings.join(' '), /Tracked edits/);
});
