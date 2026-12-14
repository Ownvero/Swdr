import { validRevisionRuns, validRevisionSets } from './fdx-revisions';
import { validateDetails } from '../story/record-review';
import { validateCharacterAdditions } from '../story/casting';
import type { Character } from '../story/series-model';
import { BLOCK_KINDS, DOCUMENT_KINDS, PROJECT_KINDS, TEXT_STYLES } from '../model';
import type { Asset, DocumentModel, Project } from '../model';
import { dataUrl, dataUrlBytes, MAX_FILE_BYTES, pack, requiredText, unpack } from './container';

const VERSION = 1;
const MAGIC = 'swdr-project';
const assetMime = /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i;

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('The project archive contains an invalid record.');
  return value as Record<string, unknown>;
}

function list(value: unknown, max = 40000): unknown[] {
  if (!Array.isArray(value) || value.length > max) throw new Error('The project archive contains an invalid collection.');
  return value;
}

function string(value: unknown, label: string): string {
  if (typeof value !== 'string') throw new Error('The project archive contains an invalid ' + label + '.');
  return value;
}

function opaqueId(value: unknown): string {
  const id = string(value, 'identifier');
  if (!/^[a-z0-9][-a-z0-9_.:]{0,127}$/i.test(id)) throw new Error('The project archive contains an invalid identifier.');
  return id;
}

function uniqueIds(values: unknown[], validate: (item: Record<string, unknown>) => void): Set<string> {
  const seen = new Set<string>();
  for (const value of values) {
    const item = record(value);
    const id = opaqueId(item.id);
    if (seen.has(id)) throw new Error('The project archive repeats identifier ' + id + '.');
    seen.add(id);
    validate(item);
  }
  return seen;
}

function optionalString(value: unknown, label: string): void {
  if (value !== undefined) string(value, label);
}

function isNonnegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function acceptKind(value: unknown, kinds: readonly string[], label: string): void {
  if (typeof value !== 'string' || !kinds.includes(value)) throw new Error('The archive contains an unknown ' + label + '.');
}

function validateDocument(
  item: Record<string, unknown>, assets: Set<string>, retainedBlocks: Map<string, Set<string>>, activeEpisodes?: Set<string>
): void {
  string(item.title, 'document title');
  opaqueId(item.revisionId);
  acceptKind(item.kind, DOCUMENT_KINDS, 'document type');
  acceptKind(item.paper, ['letter', 'a4'], 'paper size');
  if (item.episodeId !== undefined) {
    const episodeId = opaqueId(item.episodeId);
    if (activeEpisodes && !activeEpisodes.has(episodeId)) throw new Error('A document links to a missing episode.');
  }
  if (item.fdxSource !== undefined && item.fdxSource !== true) throw new Error('Invalid FDX source marker.');
  if (item.fdxRevisions !== undefined && !validRevisionSets(item.fdxRevisions)) throw new Error('Invalid FDX revision settings.');
  const scenes = new Set<string>();
  const blockIds = uniqueIds(list(item.blocks), block => {
    acceptKind(block.kind, BLOCK_KINDS, 'screenplay element');
    string(block.text, 'screenplay line');
    if (block.styles !== undefined) for (const value of list(block.styles)) {
      const range = record(value);
      acceptKind(range.style, TEXT_STYLES, 'text style');
      if (typeof range.from !== 'number' || typeof range.to !== 'number' || !Number.isSafeInteger(range.from) ||
          !Number.isSafeInteger(range.to) || range.from < 0 || range.to <= range.from) throw new Error('Invalid text style offsets.');
    }
    optionalString(block.customType, 'custom paragraph type');
    optionalString(block.sceneNumber, 'scene number');
    optionalString(block.revision, 'block revision');
    if (block.fdxRuns !== undefined && !validRevisionRuns(block.fdxRuns)) throw new Error('Invalid FDX revision ranges.');
    if (block.kind === 'scene') {
      const scene = opaqueId(block.sceneId ?? block.id);
      if (scenes.has(scene)) throw new Error('A screenplay has duplicate scene identifiers.');
      scenes.add(scene);
    }
    if (block.dual !== undefined) acceptKind(block.dual, ['left', 'right'], 'dialogue alignment');
    if (block.alternate !== undefined) list(block.alternate, 200).forEach(text => string(text, 'alternate dialogue'));
  });
  uniqueIds(list(item.beats), beat => {
    string(beat.title, 'beat title');
    string(beat.notes, 'beat notes');
    if (beat.storyline !== undefined && string(beat.storyline, 'storyline').length > 120) throw new Error('A storyline name exceeds 120 characters.');
    if (beat.setupBeatId !== undefined) opaqueId(beat.setupBeatId);
    if (beat.sceneId !== undefined) opaqueId(beat.sceneId);
  });
  uniqueIds(list(item.avRows), row => {
    string(row.video, 'video description');
    string(row.audio, 'audio description');
    if (!isNonnegativeNumber(row.durationSeconds) || row.cueSeconds !== undefined && !isNonnegativeNumber(row.cueSeconds)) {
      throw new Error('The archive contains an invalid AV timing value.');
    }
    if (row.storyboardAssetId !== undefined && !assets.has(opaqueId(row.storyboardAssetId))) {
      throw new Error('An AV storyboard links to a missing asset.');
    }
  });
  if (item.titlePage !== undefined) {
    const titlePage = record(item.titlePage);
    string(titlePage.title, 'title page title');
    for (const field of ['byline', 'author', 'contact', 'draftDate']) optionalString(titlePage[field], 'title page field');
  }
  if (item.lockedPages !== undefined) {
    const known = retainedBlocks.get(opaqueId(item.id));
    for (const page of list(item.lockedPages)) {
      const locked = record(page);
      string(locked.label, 'locked page label');
      const blockId = opaqueId(locked.firstBlockId);
      if (locked.detached !== undefined && locked.detached !== true) throw new Error('The archive contains an invalid locked page state.');
      // Older exports did not mark deleted anchors. A retained revision can verify the original block.
      if (!blockIds.has(blockId) && locked.detached !== true && !known?.has(blockId)) {
        throw new Error('A locked page links to a missing block.');
      }
    }
  }
}

interface ArchiveAsset extends Omit<Asset, 'dataUrl'> {
  entry: string;
  size: number;
  crc32?: number;
}

// fflate's synchronous reader does not verify ZIP CRCs. A manifest checksum
// catches accidental media damage, including same-size substitutions. Use an
// encrypted backup for authenticated protection of the entire archive.
const table = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

function checksum(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ table[(crc ^ byte) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}

export function exportArchive(project: Project): Uint8Array {
  const files: Record<string, Uint8Array | string> = Object.create(null);
  const assets: ArchiveAsset[] = [];
  for (const asset of project.assets) {
    const { bytes, mime } = dataUrlBytes(asset.dataUrl);
    const entry = 'assets/' + opaqueId(asset.id);
    if (Object.hasOwn(files, entry)) throw new Error('Two attached assets use the same identifier.');
    files[entry] = bytes;
    assets.push({ id: asset.id, name: asset.name, mime, addedAt: asset.addedAt, entry, size: bytes.length, crc32: checksum(bytes) });
  }
  files['manifest.json'] = JSON.stringify({ format: MAGIC, version: VERSION, project: { ...project, assets } });
  const archive = pack(files);
  if (archive.byteLength > MAX_FILE_BYTES) throw new Error('The project archive exceeds the 24 MB restore limit.');
  return archive;
}

export function importArchive(data: Uint8Array): Project {
  const files = unpack(data);
  const manifest = record(JSON.parse(requiredText(files, 'manifest.json')) as unknown);
  if (manifest.format !== MAGIC || manifest.version !== VERSION) throw new Error('This SWDR archive uses an unsupported version.');
  const project = record(manifest.project);
  opaqueId(project.id);
  string(project.title, 'project title');
  acceptKind(project.kind, PROJECT_KINDS, 'project type');
  string(project.synopsis, 'project synopsis');
  string(project.createdAt, 'creation date');
  string(project.updatedAt, 'update date');
  optionalString(project.archivedAt, 'archive date');
  const modules = record(project.modules);
  const restored: Asset[] = [];
  const assets = uniqueIds(list(project.assets, 2047), asset => {
    const id = opaqueId(asset.id);
    const mime = string(asset.mime, 'asset type');
    const entry = 'assets/' + id;
    const bytes = Object.hasOwn(files, entry) ? files[entry] : undefined;
    if (!assetMime.test(mime) || asset.entry !== entry || !bytes || asset.size !== bytes.length) {
      throw new Error('An asset is missing or inconsistent with its archive manifest.');
    }
    if (asset.crc32 !== undefined && asset.crc32 !== checksum(bytes)) throw new Error('An asset checksum failed. Restore another copy.');
    restored.push({ id, mime, name: string(asset.name, 'asset name'), addedAt: string(asset.addedAt, 'asset date'), dataUrl: dataUrl(bytes, mime) });
  });
  if (modules.story && typeof modules.story === 'object' && 'schema' in modules.story && modules.story.schema === 1) {
    const story = record(modules.story);
    for (const data of [story.draft, ...list(story.canon ?? []).map(entry => record(entry).data)]) {
      if (!data) continue;
      for (const point of list(record(data).points ?? [])) validateDetails(record(point));
      for (const character of list(record(data).characters ?? [])) {
        validateCharacterAdditions(record(character) as unknown as Character, assets);
      }
    }
  }
  const episodes = uniqueIds(list(project.episodes, 5000), episode => {
    if (!Number.isInteger(episode.season) || !Number.isInteger(episode.number)) throw new Error('The archive contains an invalid episode position.');
    string(episode.title, 'episode title');
    string(episode.synopsis, 'episode synopsis');
  });
  const folders = project.folders !== undefined
    ? uniqueIds(list(project.folders, 500), folder => {
      string(folder.name, 'folder name');
      if (typeof folder.order !== 'number' || !Number.isFinite(folder.order)) throw new Error('The archive contains an invalid folder order.');
    })
    : undefined;
  const snapshots = list(project.snapshots, 5000);
  const retainedBlocks = new Map<string, Set<string>>();
  for (const value of snapshots) {
    const document = record(record(value).document);
    const id = opaqueId(document.id);
    const known = retainedBlocks.get(id) ?? new Set<string>();
    for (const block of list(document.blocks)) known.add(opaqueId(record(block).id));
    retainedBlocks.set(id, known);
  }
  uniqueIds(list(project.documents, 5000), document => {
    validateDocument(document, assets, retainedBlocks, episodes);
    if (document.folderId !== undefined) {
      const fid = opaqueId(document.folderId);
      if (folders && !folders.has(fid)) throw new Error('A document links to a missing folder.');
    }
  });
  uniqueIds(snapshots, snapshot => {
    acceptKind(snapshot.kind, ['draft', 'issued', 'stash'], 'snapshot type');
    string(snapshot.createdAt, 'snapshot date');
    string(snapshot.label, 'snapshot label');
    const document = record(snapshot.document);
    opaqueId(document.id);
    // An immutable snapshot can retain its original episode after the working script is moved or unlinked.
    validateDocument(document, assets, retainedBlocks);
  });
  return { ...project, assets: restored } as unknown as Project;
}

export function decodeArchiveDocument(project: Project, documentId: string, revisionId: string): DocumentModel | undefined {
  const live = project.documents.find(item => item.id === documentId && item.revisionId === revisionId);
  return live ?? project.snapshots.find(snapshot => snapshot.document.id === documentId && snapshot.document.revisionId === revisionId)?.document;
}
