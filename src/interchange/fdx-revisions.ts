import type { Block, FdxRevisions } from '../model';
import { attr, elements, escapeXml, localName, xmlText, type XmlNode } from './xml';
import { fdxStyle, styleRuns } from './styles';

const settings = ['ActiveSet', 'Location', 'RevisionMode', 'RevisionsShown', 'ShowAllMarks', 'ShowAllSets', 'ShowPageColor'];
const fields = ['ID', 'Color', 'FullRevision', 'Mark', 'Name', 'PageColor', 'Style'];
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const isAttribute = (value: unknown): value is string => typeof value === 'string' && value.length <= 512;

export function validRevisionSets(value: unknown): value is FdxRevisions {
  const valid = (data: unknown, names: string[]) => isObject(data) &&
    Object.entries(data).every(([key, value]) => names.includes(key) && isAttribute(value));
  return isObject(value) && valid(value.settings, settings) && Array.isArray(value.sets) &&
    value.sets.length <= 1024 && value.sets.every(set => valid(set, fields));
}

export function readRevisionSets(node: XmlNode, warnings: Set<string>): FdxRevisions {
  const safe = (element: XmlNode, keys: string[]) => Object.fromEntries(
    Object.entries(element.attributes).filter(([key, value]) => {
      if (keys.includes(key) && isAttribute(value)) return true;
      warnings.add('Additional revision settings remain in the source FDX.');
      return false;
    })
  );
  const revisions = elements(node, 'Revision');
  if (elements(node).some(child => localName(child.tag) !== 'Revision' || elements(child).length) || revisions.length > 1024) {
    warnings.add('Additional revision data remains in the source FDX.');
  }
  return { settings: safe(node, settings), sets: revisions.slice(0, 1024).map(set => safe(set, fields)) };
}

export function writeRevisionSets(value?: FdxRevisions): string {
  if (!value) return '';
  if (!validRevisionSets(value)) throw new Error('Review malformed Final Draft revision settings before exporting.');
  const attributes = (data: Record<string, string>) =>
    Object.entries(data).map(([key, field]) => ' ' + key + '="' + escapeXml(field) + '"').join('');
  return '<Revisions' + attributes(value.settings) + '>' +
    value.sets.map(set => '<Revision' + attributes(set) + '/>').join('') + '</Revisions>';
}

export function validRevisionRuns(value: unknown): value is NonNullable<Block['fdxRuns']> {
  let end = 0;
  return Array.isArray(value) && value.length <= 20000 && value.every(run => {
    if (!isObject(run) || typeof run.end !== 'number' || !Number.isSafeInteger(run.end) || run.end <= end) return false;
    end = run.end;
    return run.id === undefined || isAttribute(run.id);
  });
}

export function readRevisionRuns(block: Block, node: XmlNode, warnings: Set<string>) {
  const paragraph = attr(node, 'RevisionID');
  const runs: NonNullable<Block['fdxRuns']> = [];
  let end = 0;
  for (const run of elements(node, 'Text')) {
    const length = xmlText(run).length;
    if (!length) continue;
    end += length;
    const id = attr(run, 'RevisionID') ?? paragraph;
    const last = runs.at(-1);
    if (last && id === last.id) last.end = end;
    else runs.push(id ? { end, id } : { end });
  }
  if (!validRevisionRuns(runs)) {
    warnings.add('Unusually large revision data remains in the source FDX.');
    return;
  }
  const first = runs.find(run => run.id && run.id !== '0')?.id;
  if (first) block.revision = first;
  if (runs.length > 1 || runs[0]?.id === '0') block.fdxRuns = runs;
  if (runs.length > 1) warnings.add('Mixed revision IDs are retained on unchanged paragraphs. Editing a paragraph applies a single revision.');
}

// Inline style boundaries and revision boundaries need not coincide. Walk both
// sequences in order and never interpolate text or attributes as raw XML.
export function writeTextRuns(block: Block): string {
  const ranges = block.fdxRuns;
  if (ranges && !validRevisionRuns(ranges)) throw new Error('Review malformed Final Draft revision ranges before exporting.');
  const useRanges = ranges?.at(-1)?.end === block.text.length &&
    ranges?.find(run => run.id && run.id !== '0')?.id === block.revision;
  let index = 0;
  let offset = 0;
  let xml = '';
  for (const run of styleRuns(block.text, block.styles)) {
    const style = run.styles.length ? ' Style="' + fdxStyle(run.styles) + '"' : '';
    const limit = offset + run.text.length;
    while (offset < limit) {
      const range = useRanges ? ranges?.[index] : undefined;
      const id = range ? range.id : block.revision;
      const end = range ? Math.min(range.end, limit) : limit;
      const revision = id ? ' RevisionID="' + escapeXml(id) + '"' : '';
      xml += '<Text' + revision + style + '>' + escapeXml(block.text.slice(offset, end)) + '</Text>';
      offset = end;
      if (range?.end === end) index++;
    }
  }
  return xml || '<Text></Text>';
}
