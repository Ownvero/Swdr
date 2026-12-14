import { newBlock, newDocument } from '../model';
import type { Block, BlockKind, DocumentModel, TitlePage } from '../model';
import { attr, element, elements, escapeXml, localName, parseXml, xmlHeader, xmlText } from './xml';
import type { XmlNode } from './xml';
import { fromFdxStyle, fromFountainEmphasis, fromRuns, toFountainEmphasis } from './styles';
import { readRevisionRuns, readRevisionSets, writeRevisionSets, writeTextRuns } from './fdx-revisions';

export interface UncertainLine {
  blockId: string;
  source: string;
  suggested: BlockKind;
  reason: string;
}

export interface ScriptConversion {
  document: DocumentModel;
  original: string;
  warnings: string[];
  uncertain: UncertainLine[];
  sourcePages?: number;
}

export const elementLabel: Record<BlockKind, string> = {
  scene: 'Scene heading', action: 'Action', character: 'Character cue', parenthetical: 'Parenthetical',
  dialogue: 'Dialogue', transition: 'Transition', shot: 'Shot', act: 'New Act', note: 'Note', general: 'General', castList: 'Cast List'
};

export const fdxType: Record<BlockKind, string> = {
  scene: 'Scene Heading', action: 'Action', character: 'Character', parenthetical: 'Parenthetical',
  dialogue: 'Dialogue', transition: 'Transition', shot: 'Shot', act: 'New Act', note: 'Note', general: 'General', castList: 'Cast List'
};

const fountainHint = /^\/\* SWDR (general|castList|shot|act) \*\/$/;
const scenePattern = /^(?:(?:INT|EXT)[./](?:INT|EXT)\.?(?=\s)|(?:INT|EXT|EST|I\/E)\.(?=\s)|INT\/EXT(?=\s))/i;
const transitionPattern = /(?:\bTO:|^FADE OUT\.|^FADE IN:)$/i;
const actPattern = /^(?:END OF )?ACT (?:[IVXLCDM]+|\d+|ONE|TWO|THREE|FOUR|FIVE)(?: [–—-] .+)?$/i;
const simpleCue = /^[\p{L}\p{M}0-9 .'\u2019#/-]+(?:\s+\([^)]{1,24}\))?$/u;
const looksUpper = (line: string) => line.length < 55 && /\p{Lu}/u.test(line) && line === line.toUpperCase() && simpleCue.test(line);

export function decodeFountain(text: string, fallbackTitle: string, loose = false): ScriptConversion {
  if (!text.trim()) throw new Error('The document has no editable text.');
  const warnings = new Set<string>();
  const uncertain: UncertainLine[] = [];
  const withoutComments = text.replace(/\/\*[\s\S]*?\*\//g, comment => {
    // Standard Fountain readers ignore these non-printing hints and read the forced action.
    if (fountainHint.test(comment)) return comment;
    warnings.add('Fountain boneyard comments remain in the original file.');
    return '';
  });
  const lines = withoutComments.replaceAll('\r\n', '\n').replaceAll('\r', '\n').split('\n');
  const titleFields: Record<string, string> = {};
  let start = 0;
  let titleField = '';
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const title = /^\s*(title|credit|author[s]?|source|draft date|contact|copyright|notes):\s*(.*)$/i.exec(line);
    if (title) {
      titleField = title[1].toLowerCase();
      titleFields[titleField] = title[2];
    } else if (titleField && /^\s+\S/.test(line)) {
      titleFields[titleField] += (titleFields[titleField] ? '\n' : '') + line.trim();
    } else {
      break;
    }
    start = index + 1;
  }
  const titlePage = start ? {
    title: titleFields.title || fallbackTitle, byline: titleFields.credit,
    author: titleFields.author ?? titleFields.authors, contact: titleFields.contact, draftDate: titleFields['draft date']
  } : undefined;
  if (titleFields.source || titleFields.copyright || titleFields.notes) warnings.add('Additional title page fields remain in the original.');
  const document = newDocument(titlePage?.title ?? fallbackTitle, 'screenplay');
  document.titlePage = titlePage;
  const blocks: Block[] = [];
  let speaking = false;
  let voice: Block[] = [];
  let lastVoice: Block[] = [];
  for (let index = start; index < lines.length; index++) {
    const raw = lines[index];
    const line = raw.trim();
    const next = lines[index + 1]?.trim() ?? '';
    if (!line) {
      if (speaking) lastVoice = voice;
      speaking = false;
      continue;
    }
    let kind: BlockKind = 'action';
    let value = line;
    const afterBreak = index === start || !lines[index - 1].trim();
    const forcedCue = line.startsWith('@');
    const dual = line.endsWith('^');
    const cue = (forcedCue ? line.slice(1) : line).replace(/\s*\^$/, '').trim();
    const upperCue = afterBreak && looksUpper(cue) && !!next;
    const hint = fountainHint.exec(line);
    if (hint) {
      if (!next.startsWith('!')) continue;
      kind = hint[1] as BlockKind;
      value = lines[++index].slice(1);
    } else if (line.startsWith('!')) {
      value = raw.slice(raw.indexOf('!') + 1);
    } else if (scenePattern.test(line) || /^\.(?!\.)\S/.test(line)) {
      kind = 'scene';
      value = line.replace(/^\./, '');
    } else if (actPattern.test(line)) {
      kind = 'act';
    } else if (/^>.*<$/.test(line)) {
      value = line.slice(1, -1).trim();
      warnings.add('Centred action and inline emphasis may need review.');
    } else if (line.startsWith('>') || transitionPattern.test(line) && !speaking) {
      kind = 'transition';
      value = line.replace(/^>\s*/, '');
    } else if (/^\[\[.*\]\]$/.test(line)) {
      kind = 'note';
      value = line.slice(2, -2).trim();
    } else if (/^(?:#{1,6}(?!.*#\s*$)\s*|=(?!=)\s*|={3,}$)/.test(line)) {
      kind = 'note';
      warnings.add('Outline markup and explicit page breaks are carried as review notes.');
    } else if (forcedCue || (upperCue && !scenePattern.test(next))) {
      kind = 'character';
      value = cue;
      if (speaking) lastVoice = voice;
    } else if (speaking && /^\(.*\)$/.test(line)) {
      kind = 'parenthetical';
    } else if (speaking) {
      kind = 'dialogue';
    } else {
      value = raw;
    }
    const block = newBlock(kind, value);
    if (hint || kind === 'action' || kind === 'dialogue' || kind === 'parenthetical') {
      const parsed = fromFountainEmphasis(value);
      block.text = parsed.text;
      if (parsed.styles) block.styles = parsed.styles;
    }
    if (kind === 'scene') {
      const number = /\s+#([^#]+)#\s*$/.exec(value);
      if (number) {
        block.sceneNumber = number[1];
        block.text = value.slice(0, number.index).trimEnd();
      }
    }
    if (kind === 'character') {
      if (dual && lastVoice.length) {
        block.dual = 'right';
        lastVoice.forEach(item => { item.dual = 'left'; });
      } else if (dual) warnings.add('The first cue of a dual dialogue pair could not be identified.');
      voice = [block];
      speaking = true;
    } else if (kind === 'dialogue' || kind === 'parenthetical') {
      block.dual = voice[0]?.dual;
      voice.push(block);
    } else {
      if (speaking) lastVoice = voice;
      speaking = false;
    }
    if (loose && (kind === 'character' && !forcedCue ||
      kind === 'action' && /^[\p{Lu}][\p{Ll}\p{M}]+(?:\s+[\p{Lu}][\p{Ll}\p{M}]+)?$/u.test(line) && next && !scenePattern.test(next))) {
      uncertain.push({ blockId: block.id, source: raw, suggested: 'character',
        reason: 'The source line could be a character cue or action text.' });
    }
    blocks.push(block);
  }
  document.blocks = blocks.length ? blocks : document.blocks;
  return { document, original: text, warnings: [...warnings], uncertain };
}

export function exportFountain(document: DocumentModel): string {
  const title = document.titlePage;
  const lines = title ? [
    ['Title', title.title], ['Credit', title.byline], ['Author', title.author],
    ['Draft date', title.draftDate], ['Contact', title.contact]
  ].filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([key, value]) => key + ': ' + value.replace(/\r?\n/g, '\n    ')) : [];
  if (lines.length) lines.push('');
  const addBoundary = () => { if (lines.length && lines[lines.length - 1] !== '') lines.push(''); };
  for (const block of document.blocks) {
    const { kind, text } = block;
    if (kind !== 'dialogue' && kind !== 'parenthetical') addBoundary();
    if (kind === 'general' || kind === 'castList' || kind === 'shot' || (kind === 'act' && !actPattern.test(text))) {
      lines.push(`/* SWDR ${kind} */`, '!' + toFountainEmphasis(text, block.styles).replace(/\r?\n/g, '\n!'));
    } else if (kind === 'scene') lines.push((scenePattern.test(text) ? '' : '.') + text + (block.sceneNumber ? ' #' + block.sceneNumber + '#' : ''));
    else if (kind === 'character') lines.push('@' + text + (block.dual === 'right' ? ' ^' : ''));
    else if (kind === 'transition') lines.push('> ' + text);
    else if (kind === 'note') lines.push('[[' + text.replace(/\r?\n/g, ' ').replaceAll(']]', '] ]') + ']]');
    else if (kind === 'dialogue' || kind === 'parenthetical' || kind === 'act') lines.push(toFountainEmphasis(text, block.styles));
    else lines.push('!' + toFountainEmphasis(text, block.styles).replace(/\r?\n/g, '\n!'));
  }
  return lines.join('\n') + '\n';
}

function paragraphText(node: XmlNode): string {
  return elements(node, 'Text').map(xmlText).join('');
}

function parseParagraph(node: XmlNode, warnings: Set<string>): Block {
  if (element(node, 'ScriptNote')) warnings.add('Embedded Final Draft script notes remain in the original file.');
  const properties = element(node, 'SceneProperties');
  if (properties && elements(properties).length) warnings.add('Additional scene properties and summaries remain in the original Final Draft file.');
  if (Object.keys(node.attributes).some(key => !['Type', 'Number', 'RevisionID'].includes(key)) ||
      elements(node, 'Text').some(run => Object.keys(run.attributes).some(key => !['Style', 'RevisionID'].includes(key)))) {
    warnings.add('Custom paragraph, font and production attributes remain in the original Final Draft file.');
  }
  const input = attr(node, 'Type') ?? 'Action';
  const translated = (Object.entries(fdxType) as [BlockKind, string][]).find(([, value]) => value === input)?.[0];
  if (!translated) warnings.add('Unrecognised Final Draft paragraphs use General formatting. Their original type names are kept for FDX export.');
  let unsupportedStyle = false;
  const styled = fromRuns(elements(node, 'Text').map(run => {
    const { styles, unsupported } = fromFdxStyle(attr(run, 'Style'));
    unsupportedStyle ||= unsupported;
    return { text: xmlText(run), styles };
  }));
  const block = newBlock(translated ?? 'general', styled.text);
  if (!translated && input) block.customType = input;
  if (styled.styles) block.styles = styled.styles;
  if (block.kind === 'scene') block.sceneNumber = attr(node, 'Number') ?? attr(element(node, 'SceneProperties'), 'Number');
  readRevisionRuns(block, node, warnings);
  if (elements(node).some(child => !['Text', 'SceneProperties', 'ScriptNote'].includes(localName(child.tag)))) {
    warnings.add('Additional paragraph elements remain in the original Final Draft file.');
  }
  if (unsupportedStyle) warnings.add('Final Draft text styles other than bold, italic and underline remain in the original.');
  return block;
}

export function decodeFdx(source: string, fallbackTitle: string): ScriptConversion {
  const root = parseXml(source);
  const content = element(root, 'Content');
  if (localName(root.tag) !== 'FinalDraft' || !content) throw new Error('The file does not contain a Final Draft screenplay.');
  const warnings = new Set<string>();
  const document = newDocument(fallbackTitle, 'screenplay');
  const titlePage = element(root, 'TitlePage');
  if (titlePage) {
    const fields = elements(element(titlePage, 'Content') ?? titlePage, 'Paragraph')
      .map(node => [attr(node, 'Type'), paragraphText(node)] as const).filter(([, text]) => !!text.trim());
    const get = (name: string) => fields.find(([key]) => key?.toLowerCase() === name)?.[1];
    const title: TitlePage = {
      title: get('title') ?? fields[0]?.[1] ?? fallbackTitle,
      byline: get('credit'), author: get('author') ?? get('authors'),
      contact: get('contact'), draftDate: get('draft date')
    };
    document.title = title.title;
    document.titlePage = title;
  }
  const pageLayout = element(root, 'PageLayout');
  const pageSize = element(pageLayout, 'PageSize') ?? element(root, 'PageSize');
  const paper = attr(pageLayout, 'PaperSize') ?? attr(pageSize, 'Name');
  const width = Number(attr(pageSize, 'Width'));
  const height = Number(attr(pageSize, 'Height'));
  if (paper?.toLowerCase() === 'a4' || Math.abs(width - 8.27) < 0.05 && Math.abs(height - 11.69) < 0.05) document.paper = 'a4';
  else if (paper && paper.toLowerCase() !== 'letter' || width && (Math.abs(width - 8.5) > 0.05 || Math.abs(height - 11) > 0.05)) {
    warnings.add('Custom paper size was mapped to Letter. Check page breaks before printing.');
  }
  const revisions = element(root, 'Revisions');
  if (revisions) document.fdxRevisions = readRevisionSets(revisions, warnings);
  if (elements(root).some(child => !['Content', 'TitlePage', 'PageLayout', 'PageSize', 'Revisions'].includes(localName(child.tag)))) {
    warnings.add('Additional Final Draft formatting, notes and document settings remain in the original.');
  }
  if (elements(content).some(child => !['Paragraph', 'DualDialogue'].includes(localName(child.tag)))) {
    warnings.add('Unrecognised script content remains in the original. Compare both drafts before saving.');
  }
  const blocks = elements(content).flatMap(paragraph => {
    const dual = localName(paragraph.tag) === 'DualDialogue' ? paragraph : element(paragraph, 'DualDialogue');
    if (!dual) return localName(paragraph.tag) === 'Paragraph' ? [parseParagraph(paragraph, warnings)] : [];
    let voices = 0;
    return elements(dual, 'Paragraph').map(node => {
      const block = parseParagraph(node, warnings);
      if (block.kind === 'character') voices++;
      block.dual = voices > 1 ? 'right' : 'left';
      return block;
    });
  });
  if (!blocks.length && xmlText(content).trim()) throw new Error('No readable Final Draft paragraphs. Export an editable Fountain copy from the original application.');
  if (blocks.length) document.blocks = blocks;
  return { document, original: blocks.map(block => block.text).join('\n'), warnings: [...warnings], uncertain: [] };
}

function fdxParagraph(block: Block): string {
  const type = block.kind === 'general' && block.customType ? escapeXml(block.customType) : fdxType[block.kind];
  const number = block.kind === 'scene' && block.sceneNumber ? ' Number="' + escapeXml(block.sceneNumber) + '"' : '';
  const runs = writeTextRuns(block);
  return '<Paragraph Type="' + type + '"' + number + '>' + runs + '</Paragraph>';
}

export function exportFdx(document: DocumentModel): string {
  const paragraphs: string[] = [];
  for (let index = 0; index < document.blocks.length; index++) {
    const block = document.blocks[index];
    if (block.kind === 'note') continue;
    if (block.kind !== 'character' || block.dual !== 'left') {
      paragraphs.push(fdxParagraph(block));
      continue;
    }
    // ProseMirror marks the two cues. Imported scripts may also mark
    // the speeches. Preserve either representation through edit and export.
    let partner = index + 1;
    const speech = (item?: Block) => item?.kind === 'dialogue' || item?.kind === 'parenthetical';
    while (speech(document.blocks[partner])) partner++;
    const right = document.blocks[partner];
    if (right?.kind !== 'character' || right.dual !== 'right') {
      paragraphs.push(fdxParagraph(block));
      continue;
    }
    let end = partner + 1;
    while (speech(document.blocks[end])) end++;
    paragraphs.push('<Paragraph><DualDialogue>' + document.blocks.slice(index, end).map(fdxParagraph).join('') +
      '</DualDialogue></Paragraph>');
    index = end - 1;
  }
  const title = document.titlePage;
  const titlePage = title ? '<TitlePage><Content>' + [
    ['Title', title.title], ['Credit', title.byline], ['Author', title.author], ['Contact', title.contact], ['Draft Date', title.draftDate]
  ].filter((entry): entry is [string, string] => Boolean(entry[1])).map(([key, value]) =>
    '<Paragraph Type="' + key + '"><Text>' + escapeXml(value) + '</Text></Paragraph>').join('') + '</Content></TitlePage>' : '';
  return xmlHeader + '<FinalDraft DocumentType="Script" Template="No" Version="1"><Content>' +
    paragraphs.join('') + '</Content>' + titlePage + '<PageLayout PaperSize="' +
    (document.paper === 'a4' ? 'A4"><PageSize Width="8.27" Height="11.69"/>' : 'Letter"><PageSize Width="8.50" Height="11.00"/>') +
    '</PageLayout>' + writeRevisionSets(document.fdxRevisions) + '</FinalDraft>';
}
