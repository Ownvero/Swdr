import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { newBlock, newDocument } from '../src/model';
import { exportPdf, pdfGlyphLoss } from '../src/interchange/pdf-write';
import { decodePdf } from '../src/interchange/pdf-read';
import { paginateDocument } from '../src/writing/layout';

for (const paper of ['a4', 'letter'] as const) {
  test('Unicode PDF embeds a searchable font and preserves the ' + paper + ' screenplay grid', async () => {
    const script = newDocument('Drift', 'screenplay');
    script.paper = paper;
    script.titlePage = { title: 'Αντίο Θάλασσα', author: 'Марія Яворська', contact: 'Zoë — Reykjavík' };
    script.blocks = [
      { ...newBlock('scene', 'INT. STUDIO — ŁÓDŹ — DAY'), sceneNumber: '6C' },
      newBlock('action', 'Český Krumlov, Chișinău, İstanbul, Łódź, Αθήνα.'),
      { ...newBlock('action', 'Café. No! Добрий день! Żółć.'), styles: [
        { from: 0, to: 4, style: 'italic' }, { from: 10, to: 22, style: 'bold' }, { from: 23, to: 27, style: 'underline' }
      ], revision: 'Blue' },
      { ...newBlock('character', 'СВІТЛАНА'), dual: 'left' },
      { ...newBlock('dialogue', 'Спробуй ще!'), dual: 'left' },
      { ...newBlock('character', 'ΑΛΕΞΑΝΔΡΟΣ'), dual: 'right' },
      { ...newBlock('dialogue', 'Καλημέρα!'), dual: 'right' },
      newBlock('action', 'An ordinary line of text.'),
      newBlock('action', 'Cafe\u0301 with a combining accent.'),
      newBlock('transition', 'FADE OUT.')
    ];
    assert.equal(pdfGlyphLoss(script), false);
    const bytes = exportPdf(script);
    const pdf = Buffer.from(bytes).toString('latin1');
    assert.match(pdf, paper === 'a4' ? /\/MediaBox \[0 0 595\.27559 841\.88976\]/ : /\/MediaBox \[0 0 612 792\]/);
    assert.match(pdf, /\/Subtype \/Type0 \/BaseFont \/NotoSansMono-Regular \/Encoding \/Identity-H/);
    assert.match(pdf, /\/DW 600 \/CIDToGIDMap \/Identity/);
    assert.match(pdf, /\/ToUnicode \d+ 0 R/);
    assert.match(pdf, /\/FontFile2 \d+ 0 R/);
    assert.match(pdf, /\/U 12 Tf/);
    assert.match(pdf, / 0.2 1 108 /);
    assert.match(pdf, /2 Tr/);
    assert.match(pdf, / 0.6 re f/);
    const header = /\/Length1 (\d+) \/Length (\d+) >>\nstream\n/.exec(pdf)!;
    const start = header.index + header[0].length;
    const ttf = inflateSync(bytes.slice(start, start + Number(header[2])));
    assert.equal(ttf.length, Number(header[1]));
    assert.equal(createHash('sha256').update(ttf).digest('hex'), '6b692c4b6d15ccf59f1c1fe8d11cb8a92f51960f3e9f1f523781755a3af7e29f');
    const xref = Number(/startxref\n(\d+)/.exec(pdf)![1]);
    assert.equal(pdf.slice(xref, xref + 4), 'xref');
    const rows = [...pdf.slice(xref).matchAll(/(\d{10}) 00000 n/g)];
    rows.forEach(([, offset], index) => assert(pdf.startsWith((index + 1) + ' 0 obj', Number(offset))));
    const result = await decodePdf(bytes, 'Test');
    assert.equal(result.sourcePages, paginateDocument(script).pages.length);
    assert.equal(result.document.paper, paper);
    for (const block of script.blocks) assert(result.original.includes(block.text.normalize('NFC')), block.text);
    assert(result.original.includes(script.titlePage.author!));
    assert(result.original.includes(script.titlePage.contact!));
  });
}

test('unsupported Unicode is refused even when a caller skips PDF preflight', () => {
  const script = newDocument('Missing glyph', 'screenplay');
  script.blocks = [newBlock('action', 'The caption reads 未完成.')];
  assert.equal(pdfGlyphLoss(script), true);
  assert.throws(() => exportPdf(script), /U\+672A.*browser print/);
});

test('multilingual timed AV preserves the full heading and both audio and video', async () => {
  const script = newDocument('A ' + 'long caption '.repeat(5) + 'Κυριακή', 'av');
  script.avRows = [{ id: 'first', video: 'Світанок', audio: 'Σιωπή', durationSeconds: 18 }];
  const { original } = await decodePdf(exportPdf(script), 'AV');
  for (const value of [script.title, script.avRows[0].video, script.avRows[0].audio]) assert(original.includes(value));
});
