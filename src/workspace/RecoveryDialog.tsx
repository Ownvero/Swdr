import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useState } from 'react';
import { download, exportArchive, fileBase } from '../interchange';
import type { JournalEntry, RecoveredDraft } from './database';

export function RecoveryDialog({ recovered, stranded, onClose }: {
  recovered: RecoveredDraft[];
  stranded: JournalEntry[];
  onClose: () => void;
}) {
  const [failure, setFailure] = useState<{ draft: RecoveredDraft; message: string }>();
  const dismiss = (open: boolean) => { if (!open) onClose(); };
  const ordered = [...recovered].sort((left, right) => right.project.updatedAt.localeCompare(left.project.updatedAt));

  function saveDraft(draft: RecoveredDraft) {
    const { project } = draft;
    try {
      download(`${fileBase(project.title)} - recovered.swdr`, 'application/zip', exportArchive(project));
      setFailure(undefined);
    } catch (cause) {
      setFailure({ draft, message: cause instanceof Error ? cause.message : 'The recovery archive could not be downloaded.' });
    }
  }

  return <Dialog isOpen onOpenChange={dismiss} width={640} maxHeight="88dvh">
    <Layout
      header={<DialogHeader title="Recovered drafts" onOpenChange={dismiss} />}
      content={<LayoutContent><VStack gap={4}>
        {ordered.length > 0 && <>
          <Text as="p">Another tab saved first. Your edits are stored as a separate recovery copy. Download the archive and restore it in a fresh browser profile to compare the two drafts.</Text>
          <Table aria-label="Recovery copies">
            <TableHeader><TableHeaderCell>Project</TableHeaderCell><TableHeaderCell>Last edited</TableHeaderCell><TableHeaderCell>Archive</TableHeaderCell></TableHeader>
            <TableBody>{ordered.map(draft => <TableRow key={draft.id} id={draft.id}>
              <TableCell>{draft.project.title}</TableCell>
              <TableCell><time dateTime={draft.project.updatedAt}>{new Date(draft.project.updatedAt).toLocaleString()}</time></TableCell>
              <TableCell><Button label="Download recovery archive" onClick={() => saveDraft(draft)} /></TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </>}
        {stranded.length > 0 && <>
          <Text as="p">An interrupted write left edits whose original version is unavailable. Download their recorded text and changes to recover them manually.</Text>
          <Button label="Download interrupted edits" onClick={() =>
            download('SWDR interrupted edits.json', 'application/json', JSON.stringify(stranded, null, 2))} />
        </>}
        {failure && <>
          <p role="alert">{failure.message}</p>
          <Button label="Download recovery data" onClick={() => {
            const { project } = failure.draft;
            download(`${fileBase(project.title)} - recovered.json`, 'application/json', JSON.stringify(project, null, 2));
          }} />
        </>}
      </VStack></LayoutContent>}
    />
  </Dialog>;
}
