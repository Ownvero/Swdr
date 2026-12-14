import type { DocumentModel } from '../model';
import { geometryFor, paginateDocument, revisionInk, wrapManuscriptText } from '../writing/layout';
import type { LaidOutLine, PageGeometry, WritingPage } from '../writing/layout';
import { timedRows, timingLabel } from '../writing/av-timing';
import { styleRuns } from './styles';
import { hasPdfGlyph, PdfFont } from './pdf-font';

function needsEmbeddedFont(text: string): boolean {
  return /[^ -~]/u.test(text);
}

function pdfLiteral(text: string): string {
  return '(' + text.replace(/[()\\]/g, '\\$&') + ')';
}

const decimal = (value: number) => Number(value.toFixed(5));
function color(label?: string): string {
  const ink = revisionInk(label);
  if (!ink) return '0 0 0';
  return [1, 3, 5].map(index => decimal(Number.parseInt(ink.slice(index, index + 2), 16) / 255)).join(' ');
}

function lineCommands(line: LaidOutLine, geometry: PageGeometry, embedded?: PdfFont): string {
  const runs = styleRuns(line.text, line.styles);
  if (embedded) for (const run of runs) run.text = run.text.normalize('NFC');
  const width = runs.reduce((sum, run) => sum + Array.from(run.text).length, 0) * geometry.glyphWidth;
  const shift = line.align === 'right' ? line.width - width : line.align === 'center' ? (line.width - width) / 2 : 0;
  const commands: string[] = [];
  const y = decimal(geometry.height - line.y);
  const ink = color(line.revision);
  let column = 0;
  for (const run of runs) {
    const x = decimal(line.x + shift + column * geometry.glyphWidth);
    const bold = run.styles.includes('bold');
    const italic = run.styles.includes('italic');
    const face = embedded ? 'U' : 'F' + (1 + Number(bold) + 2 * Number(italic));
    // Oblique matrix and stroke preserve emphasis on a single embedded face.
    // Isolate the render mode from later lines, including plain Courier.
    const stroke = embedded && bold;
    const shear = embedded && italic ? 0.2 : 0;
    const text = embedded ? embedded.encode(run.text) : pdfLiteral(run.text);
    const command = `BT ${stroke ? '2 Tr ' : ''}/${face} ${geometry.fontSize} Tf ${ink} rg 1 0 ${shear} 1 ${x} ${y} Tm ${text} Tj ET`;
    commands.push(stroke ? `q ${ink} RG 0.35 w ${command} Q` : command);
    const length = Array.from(run.text).length;
    if (run.styles.includes('underline')) {
      commands.push(`${ink} rg ${x} ${decimal(y - 1.6)} ${decimal(length * geometry.glyphWidth)} 0.6 re f`);
    }
    column += length;
  }
  return commands.join('\n');
}

function layoutAv(document: DocumentModel): { geometry: PageGeometry; pages: WritingPage[] } {
  const geometry = { ...geometryFor(document.paper), fontSize: 10, glyphWidth: 6, left: 40, right: 40, top: 42, bottom: 42 };
  const available = geometry.width - geometry.left - geometry.right;
  const timeBox = 132;
  const gap = 18;
  const column = (available - timeBox - 2 * gap) / 2;
  const timed = timedRows(document.avRows);
  const pages: WritingPage[] = [];
  let lines: LaidOutLine[] = [];
  let y = geometry.top;
  function add(text: string, x: number, width: number, rowY: number, blockId = '') {
    lines.push({ kind: 'action', align: 'left', blockId, text, x, y: rowY, width });
  }
  const maxWidth = Math.floor(column / geometry.glyphWidth);
  function nextPage() {
    lines = [];
    pages.push({ label: String(pages.length + 1), lines });
    y = geometry.top;
    const title = document.title + (pages.length > 1 ? ' (continued)' : '');
    const heading = wrapManuscriptText(title, Math.floor(available / geometry.glyphWidth));
    if (heading.length > 12) throw new Error('The AV heading is too long for the page. Shorten the title or use an editable export.');
    heading.forEach((part, index) => add(part, geometry.left, available, y + index * geometry.lineHeight));
    y += (heading.length - 1) * geometry.lineHeight;
    y += 26;
    add('TIMECODE', geometry.left, timeBox, y);
    add('VIDEO', geometry.left + timeBox + gap, column, y);
    add('AUDIO', geometry.left + timeBox + 2 * gap + column, column, y);
    y += 22;
  }
  nextPage();
  for (const row of timed.rows) {
    const video = wrapManuscriptText(row.video, maxWidth);
    const audio = wrapManuscriptText(row.audio, maxWidth);
    const count = Math.max(video.length, audio.length);
    for (let index = 0; index < count; index++) {
      const acrossPage = y > geometry.height - geometry.bottom;
      if (acrossPage) nextPage();
      if (index === 0 || acrossPage) {
        const label = timingLabel(row.startSeconds) + '–' + timingLabel(row.endSeconds);
        const timeLines = wrapManuscriptText(acrossPage && index ? 'Continued ' + label : label, Math.floor(timeBox / geometry.glyphWidth));
        timeLines.forEach((time, number) => add(time, geometry.left, timeBox, y + number * geometry.lineHeight, row.id));
        if (video[index] !== undefined) add(video[index], geometry.left + timeBox + gap, column, y, row.id);
        if (audio[index] !== undefined) add(audio[index], geometry.left + timeBox + 2 * gap + column, column, y, row.id);
        y += Math.max(1, timeLines.length) * geometry.lineHeight;
      } else {
        if (video[index] !== undefined) add(video[index], geometry.left + timeBox + gap, column, y, row.id);
        if (audio[index] !== undefined) add(audio[index], geometry.left + timeBox + 2 * gap + column, column, y, row.id);
        y += geometry.lineHeight;
      }
    }
    y += 12;
  }
  if (y > geometry.height - geometry.bottom) nextPage();
  add('TOTAL RUNTIME  ' + timingLabel(timed.durationSeconds), geometry.left, available, y);
  return { geometry, pages };
}

export function pdfGlyphLoss(document: DocumentModel): boolean {
  const { pages } = document.kind === 'av' ? layoutAv(document) : paginateDocument(document);
  return pages.some(page => page.lines.some(line => needsEmbeddedFont(line.text) &&
    styleRuns(line.text, line.styles).some(run => [...run.text.normalize('NFC')].some(character => !hasPdfGlyph(character)))));
}

export function exportPdf(document: DocumentModel): Uint8Array {
  const { geometry, pages } = document.kind === 'av' ? layoutAv(document) : paginateDocument(document);
  // Keep the existing byte-exact print path for ASCII scripts. Unicode lines
  // share a single embedded font and a searchable, document-specific CMap.
  const embedded = pages.some(page => page.lines.some(line => needsEmbeddedFont(line.text))) ? new PdfFont() : undefined;
  const streams = pages.map(page => page.lines.map(line => lineCommands(line, geometry, embedded)).join('\n'));
  const faces = embedded ? [] : pages.some(page => page.lines.some(line => line.styles?.length))
    ? ['Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique'] : ['Courier'];
  const unicodeId = 3 + faces.length;
  const unicodeObjects = embedded?.objects(unicodeId) ?? [];
  const first = unicodeId + unicodeObjects.length;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map((_, index) => (first + index * 2) + ' 0 R').join(' ') + '] >>',
    ...faces.map(face => '<< /Type /Font /Subtype /Type1 /BaseFont /' + face + ' /Encoding /WinAnsiEncoding >>'),
    ...unicodeObjects
  ];
  const fonts = embedded ? '/U ' + unicodeId + ' 0 R' :
    faces.map((_, index) => '/F' + (index + 1) + ' ' + (3 + index) + ' 0 R').join(' ');
  for (const stream of streams) {
    const contents = objects.length + 2;
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + decimal(geometry.width) + ' ' + decimal(geometry.height) + ']' +
      ' /Resources << /Font << ' + fonts + ' >> >> /Contents ' + contents + ' 0 R >>');
    objects.push('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream');
  }
  const parts: string[] = [embedded ? '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n' : '%PDF-1.4\n'];
  const offsets: number[] = [];
  let length = parts[0].length;
  objects.forEach((value, index) => {
    offsets.push(length);
    const item = (index + 1) + ' 0 obj\n' + value + '\nendobj\n';
    parts.push(item);
    length += item.length;
  });
  parts.push('xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' +
    offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('') +
    'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + length + '\n%%EOF\n');
  const output = parts.join('');
  if (!embedded) return new TextEncoder().encode(output);
  const bytes = new Uint8Array(output.length);
  for (let index = 0; index < output.length; index++) bytes[index] = output.charCodeAt(index);
  return bytes;
}
