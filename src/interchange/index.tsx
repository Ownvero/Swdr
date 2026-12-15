import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Project, WorkspaceViewProps } from '../model';
import { useAccess } from '../workspace/access';
import { exportNotice, retainsFdxExport } from './export-policy';
import { exportArchive } from './archive';
import { encryptBackup } from './encrypted-backup';
import { exportAvDocx, exportDocx } from './office';
import { exportFdx, exportFountain } from './screenplay';
import { exportAvCsv, exportAvXlsx, exportAvYaml } from './tabular';
import './interchange.css';

export { exportArchive, importArchive } from './archive';
export { readImport } from './intake';
export { acceptAvRevision, acceptRevision, reviewAvRevision, reviewRevision } from './reconcile';

export function download(name: string, type: string, content: string | Uint8Array) {
  const part = typeof content === 'string' ? content : Uint8Array.from(content).buffer;
  const href = URL.createObjectURL(new Blob([part], { type }));
  const link = window.document.createElement('a');
  link.href = href;
  link.download = name;
  window.document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 30000);
}

// eslint-disable-next-line no-control-regex -- Remove characters the download filename cannot contain.
export const fileBase = (title: string) => title.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').slice(0, 120) || 'SWDR';

interface ExportFile {
  label: string;
  extension: string;
  type: string;
  content: () => string | Uint8Array | Promise<Uint8Array>;
  project?: boolean;
}

function markBackup(project: Project) {
  try { localStorage.setItem(`swdr-backup:${project.id}`, new Date().toISOString()); } catch { /* reminder only */ }
}

function BackupDialog({ project, onClose, onStatus }: { project: Project; onClose: () => void; onStatus: (message: string) => void }) {
  const [phrase, setPhrase] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const task = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => task.current?.abort(), []);
  function cancel() {
    task.current?.abort();
    onClose();
  }
  async function save() {
    if (task.current) return;
    if (phrase !== repeat) { setError('The passphrases do not match.'); return; }
    const controller = new AbortController();
    task.current = controller;
    setSaving(true);
    setError('');
    try {
      const bytes = await encryptBackup(project, phrase, controller.signal);
      controller.signal.throwIfAborted();
      // Keep the project name out of the unencrypted filename.
      download(`SWDR backup ${new Date().toISOString().slice(0, 10)}.swdrx`, 'application/octet-stream', bytes);
      markBackup(project);
      onStatus('Encrypted backup download started.');
      onClose();
    } catch (cause) {
      if (controller.signal.aborted) return;
      task.current = undefined;
      setSaving(false);
      setError(cause instanceof Error ? cause.message : 'Could not create an encrypted backup.');
    }
  }
  const dismiss = (open: boolean) => { if (!open) cancel(); };
  return <Dialog isOpen onOpenChange={dismiss} width="30rem">
    <Layout header={<DialogHeader title="Encrypted backup" onOpenChange={dismiss} />}
      content={<LayoutContent>
        <VStack as="form" gap={4} onSubmit={event => { event.preventDefault(); void save(); }}>
          <Text>Protect a complete copy of this project, including drafts, versions and media. Your working copy stays as it is.</Text>
          <TextInput label="Backup passphrase" type="password" autoComplete="new-password" value={phrase} onChange={setPhrase}
            description="Use at least 12 characters. Several unrelated words work well." hasAutoFocus isDisabled={saving} />
          <TextInput label="Confirm passphrase" type="password" autoComplete="new-password" value={repeat} onChange={setRepeat} isDisabled={saving} />
          <Text type="supporting">Keep the passphrase somewhere safe. SWDR cannot recover it. To restore, choose Import script and open the .swdrx file.</Text>
          {error && <Text role="alert" style={{ color: 'var(--color-text-error)' }}>{error}</Text>}
          <HStack gap={2} wrap="wrap" justify="end">
            <Button type="button" label="Cancel" variant="secondary" onClick={cancel} />
            <Button type="submit" label="Download encrypted backup" variant="primary" isLoading={saving} isDisabled={!phrase || !repeat} />
          </HStack>
        </VStack>
      </LayoutContent>} />
  </Dialog>;
}

export function ExportActions({ project, document, onStatus, includeProject = true }:
  Pick<WorkspaceViewProps, 'project' | 'document' | 'onStatus'> & { includeProject?: boolean }) {
  const [backup, setBackup] = useState(false);
  const access = useAccess();
  const fdxEnabled = access.has('fdx') || retainsFdxExport(project, document);
  const pdf: ExportFile = { label: 'PDF', extension: 'pdf', type: 'application/pdf', content: async () => (await import('./pdf-write')).exportPdf(document) };
  const docxType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const formats: ExportFile[] = document.kind === 'av' ? [
    pdf,
    { label: 'Two-column Word', extension: 'docx', type: docxType, content: () => exportAvDocx(document.avRows, document.paper) },
    { label: 'CSV table', extension: 'csv', type: 'text/csv;charset=utf-8', content: () => exportAvCsv(document.avRows) },
    { label: 'Excel table', extension: 'xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', content: () => exportAvXlsx(document.avRows) },
    { label: 'YAML data', extension: 'yaml', type: 'application/yaml', content: () => exportAvYaml(document.avRows) }
  ] : [
    pdf,
    { label: 'Final Draft', extension: 'fdx', type: 'application/xml', content: () => exportFdx(document) },
    { label: 'Fountain', extension: 'fountain', type: 'text/plain;charset=utf-8', content: () => exportFountain(document) },
    { label: 'Word', extension: 'docx', type: docxType, content: () => exportDocx(document) },
    { label: 'Plain text', extension: 'txt', type: 'text/plain;charset=utf-8', content: () => document.blocks.map(block => block.text).join('\n') + '\n' }
  ];
  if (includeProject) formats.push({ label: 'Project archive', extension: 'swdr', type: 'application/zip', project: true, content: () => exportArchive(project) });

  async function save(format: ExportFile) {
    try {
      if (format.extension === 'fdx' && !fdxEnabled) {
        access.plans();
        return;
      }
      const content = await format.content();
      download(fileBase(format.project ? project.title : document.title) + '.' + format.extension, format.type, content);
      if (format.project) markBackup(project);
      onStatus(format.label + ' export downloaded.' + exportNotice(document, format.extension));
    } catch (error) {
      onStatus(error instanceof Error ? error.message : 'The export could not be created.');
    }
  }

  return <><details className="export-actions">
    <summary><Download size={15}/> Export</summary>
    <VStack className="export-menu">{formats.map(format => <button type="button" key={format.extension} onClick={event => {
      void save(format);
      event.currentTarget.closest('details')?.removeAttribute('open');
    }}>
      {format.label}<code>{format.extension === 'fdx' && !fdxEnabled ? 'Pro' : '.' + format.extension}</code>
    </button>)}
    {includeProject && <button type="button" aria-haspopup="dialog" onClick={event => {
      event.currentTarget.closest('details')?.removeAttribute('open');
      setBackup(true);
    }}>Encrypted backup<code>.swdrx</code></button>}
    </VStack>
  </details>
    {includeProject && backup && <BackupDialog project={project} onStatus={onStatus} onClose={() => setBackup(false)} />}
  </>;
}
