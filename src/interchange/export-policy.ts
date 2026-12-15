import type { DocumentModel, Project } from '../model';

// New imports carry a document marker. Older projects retained the source bytes
// at project scope only, without a document link. Keep those exports available.
export function retainsFdxExport(project: Project, document: DocumentModel): boolean {
  if (document.fdxSource === true || project.snapshots.some(item =>
    item.document.id === document.id && item.document.fdxSource === true)) return true;
  return !project.documents.some(item => item.fdxSource) && project.assets.some(asset =>
    asset.mime === 'application/xml' && /\.fdx$/i.test(asset.name));
}

export function exportNotice(document: DocumentModel, extension: string): string {
  if (extension === 'swdr') return '';
  const omitted: string[] = [];
  if (document.kind === 'av') {
    if (document.avRows.some(row => row.storyboardAssetId)) omitted.push('storyboard images');
  } else {
    if (extension !== 'fountain' && extension !== 'txt' && document.blocks.some(block => block.kind === 'note')) omitted.push('private notes');
    if (document.comments?.length) omitted.push('comments');
    if (document.blocks.some(block => block.alternate?.length)) omitted.push('alternate lines');
    if (extension !== 'pdf' && document.lockedPages?.length) omitted.push('page locks');
    if (extension !== 'pdf' && extension !== 'fdx' && document.blocks.some(block => block.revision)) omitted.push('revision marks');
    if (extension === 'docx' && document.blocks.some(block => block.dual)) omitted.push('side-by-side dialogue layout');
  }
  return omitted.length ? ' Keep a project archive for ' + omitted.join(', ') + '.' : '';
}
