import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { useClipboard } from '@astryxdesign/core/hooks';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Check, Copy, Crown, Link2, Minus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errorMessage, teamRequest } from './team-client';
import type { TeamAccount, TeamConnectorLink, TeamConnectorStatus, TeamListing } from './team-contract';
import './plans.css';

export const PRO_PRICE = '£99';

const ROWS: Array<[string, boolean | string, boolean | string]> = [
  ['Writing, story, production and Creator studio on your device', true, true],
  ['Imports and exports (FDX, Fountain, Celtx, Fade In, PDF, Word…)', true, true],
  ['Cloud team projects with live co-writing', '1 project', 'Unlimited'],
  ['AI partner on the workspace model', '10 a day', '150 a day'],
  ['AI partner with your own key or OpenRouter', true, true],
  ['Claude and ChatGPT connector', false, true],
  ['Future features', 'Most', 'All, for life']
];

function cell(value: boolean | string) {
  if (value === true) return <Check size={16} aria-label="Included" className="plans-yes" />;
  if (value === false) return <Minus size={16} aria-label="Not included" className="plans-no" />;
  return value;
}

/** Starts Stripe Checkout for the lifetime upgrade, or sends a signed-out visitor to sign in first. */
export async function upgrade(onError: (message: string) => void) {
  try {
    const { url } = await teamRequest<{ url: string }>('checkout');
    window.location.assign(url);
  } catch (error) {
    if ((error as { status?: number }).status === 401) window.location.hash = '#team';
    else onError(errorMessage(error));
  }
}

export function PlansDialog({ account, onClose }: { account?: TeamAccount; onClose: () => void }) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const pro = account?.plan === 'pro' && account.billing;
  return <Dialog isOpen onOpenChange={open => { if (!open) onClose(); }} width={680}>
    <Layout header={<DialogHeader title="SWDR plans" subtitle="Free forever on your device. Pro is one payment, for life — no subscription." onOpenChange={open => { if (!open) onClose(); }} />}
      content={<LayoutContent>
        <div className="plans">
          <table className="plans-table">
            <thead><tr><th scope="col"><span className="sr-only">Feature</span></th><th scope="col">Free<small>£0</small></th>
              <th scope="col" className="plans-pro">Pro<small>{PRO_PRICE} once</small></th></tr></thead>
            <tbody>{ROWS.map(([label, free, paid]) => <tr key={label}><th scope="row">{label}</th><td>{cell(free)}</td><td className="plans-pro">{cell(paid)}</td></tr>)}</tbody>
          </table>
          {pro ? <p className="plans-owned"><Crown size={16} aria-hidden="true" /> You have SWDR Pro for life. Thank you.</p>
            : account?.billing === false ? <p className="plans-note">Upgrades are not open on this workspace yet, so every account has Pro limits for now.</p>
            : <div className="plans-cta">
              <Button label={account ? `Get Pro for life — ${PRO_PRICE}` : 'Sign in to get Pro'} variant="primary" icon={<Crown size={16} aria-hidden="true" />} isLoading={busy}
                onClick={() => { setBusy(true); void upgrade(message => { setError(message); setBusy(false); }); }} />
              <small>Secure payment by Stripe. Pro unlocks as soon as the payment clears.</small>
            </div>}
          {error && <p className="plans-error" role="alert">{error}</p>}
        </div>
      </LayoutContent>} />
  </Dialog>;
}

type ConnectorStatus = TeamConnectorStatus & { allowed: boolean };

export function ConnectorDialog({ account, onClose }: { account: TeamAccount; onClose: () => void }) {
  const [status, setStatus] = useState<ConnectorStatus>();
  const [projects, setProjects] = useState<TeamListing[]>([]);
  const [projectId, setProjectId] = useState<string>();
  const [link, setLink] = useState<TeamConnectorLink>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<'create' | 'revoke'>();
  const [loadingProjects, setLoadingProjects] = useState(true);
  const { copy, isCopied } = useClipboard({ announce: 'Connector link copied' });

  useEffect(() => {
    let current = true;
    void teamRequest<ConnectorStatus>('connector').then(async result => {
      if (current) {
        setStatus(result);
        if (result.active) setProjectId(result.projectId);
      }
      if (result.allowed && current) {
        const available = await teamRequest<TeamListing[]>('list');
        if (current) setProjects(available);
      }
    }).catch(cause => { if (current) setError(errorMessage(cause)); })
      .finally(() => { if (current) setLoadingProjects(false); });
    return () => { current = false; };
  }, []);

  const create = async () => {
    if (!projectId) return;
    setBusy('create');
    setError(undefined);
    try {
      const result = await teamRequest<TeamConnectorLink>('connector-create', { projectId });
      setLink(result);
      setStatus({ active: true, allowed: true, projectId: result.projectId, expiresAt: result.expiresAt });
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(undefined);
    }
  };

  const revoke = async () => {
    setBusy('revoke');
    setError(undefined);
    try {
      await teamRequest<TeamConnectorStatus>('connector-revoke');
      setLink(undefined);
      setStatus(current => current && { active: false, allowed: current.allowed });
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(undefined);
    }
  };

  const date = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const activeProject = status?.active && projects.find(project => project.id === status.projectId);
  return <Dialog isOpen onOpenChange={open => { if (!open) onClose(); }} width={640}>
    <Layout header={<DialogHeader title="Claude and ChatGPT connector" subtitle={`Signed in as ${account.email}`} onOpenChange={open => { if (!open) onClose(); }} />}
      content={<LayoutContent>
        <VStack gap={4}>
          <Text>The connector shares read-only access to one cloud team project for 30 days. It includes scripts and outlines within the episode permissions you have when you create it.</Text>
          {status && !status.allowed ? <VStack gap={2} hAlign="start">
            <Text>The connector is part of SWDR Pro ({PRO_PRICE} once, for life).</Text>
            <Button label="Get Pro" variant="primary" size="sm" icon={<Crown size={14} aria-hidden="true" />} onClick={() => void upgrade(setError)} />
          </VStack>
            : link ? <>
              <HStack gap={2} align="end">
                <TextInput label="Private connector link" value={link.url} isReadOnly width="100%" />
                <Button label={isCopied ? 'Copied' : 'Copy link'} variant="secondary" icon={<Copy size={14} aria-hidden="true" />}
                  onClick={() => { void copy(link.url).then(copied => { if (!copied) setError('Select the link and copy it manually.'); }); }} />
              </HStack>
              <Text type="supporting">Anyone with the link can read the selected project within your access. It expires {date(link.expiresAt)} and can be revoked here.</Text>
              <ol className="connector-steps">
                <li>In Claude, open Settings → Connectors → Add custom connector. Name it SWDR and paste the link.</li>
                <li>In ChatGPT developer mode, create a custom connector, paste the link and choose No authentication.</li>
                <li>Ask the assistant to read a scene and give you notes.</li>
              </ol>
            </>
            : <VStack gap={2} hAlign="start">
              <Selector label="Team project" placeholder="Choose a team project" value={projectId} onChange={setProjectId} hasSearch
                isLoading={loadingProjects} isDisabled={!!busy} options={projects.map(project => ({ label: project.title, value: project.id }))} />
              <Button label={status?.active ? 'Replace connector link' : 'Create connector link'} variant="primary" icon={<Link2 size={14} aria-hidden="true" />}
                onClick={() => void create()} isDisabled={!status || !projectId || !!busy} isLoading={busy === 'create'} />
              {!loadingProjects && status?.allowed && projects.length === 0 && <Text type="supporting">Use <strong>Create private copy</strong> to add a project to the team workspace.</Text>}
              {status?.active && <Text type="supporting">Active{activeProject ? ` for ${activeProject.title}` : ''} until {date(status.expiresAt)}.
                {status.lastUsed ? ` Last used ${date(status.lastUsed)}.` : ''} Creating a link revokes the previous one.</Text>}
            </VStack>}
          {status?.active && <HStack><Button label="Revoke connector link" variant="ghost" size="sm" icon={<Trash2 size={14} aria-hidden="true" />}
            onClick={() => void revoke()} isDisabled={!!busy} isLoading={busy === 'revoke'} /></HStack>}
          {error && <Banner status="error" title={error} collapsible={false} />}
        </VStack>
      </LayoutContent>} />
  </Dialog>;
}
