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
import { accountApi } from './account-api';
import { FEATURES } from './features';
import { HOSTED_LIMITS } from './entitlements';
import { useAccess } from './access';
import { restorePurchase } from './licence';
import './plans.css';

export const PRO_PRICE = '£99';

export function PlansLoader({ onClose }: { onClose: () => void }) {
  const [account, setAccount] = useState<TeamAccount>();
  const [availability, setAvailability] = useState<'pending' | 'online' | 'unavailable'>('pending');
  useEffect(() => {
    let current = true;
    void accountApi.session().then(result => {
      if (current) { setAccount(result); setAvailability('online'); }
    }, error => { if (current) setAvailability(error.status === 401 ? 'online' : 'unavailable'); });
    return () => { current = false; };
  }, []);
  return <PlansDialog account={account} availability={availability} onClose={onClose} />;
}

const ROWS: Array<[string, boolean | string, boolean | string]> = [
  ...Object.values(FEATURES).map(([tier, label]): [string, boolean, boolean] => [label, tier === 'free', true]),
  ['Team projects on a configured workspace', String(HOSTED_LIMITS.free.teamProjects), 'Unlimited']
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
    if (new URL(url).origin !== 'https://checkout.stripe.com') throw new Error('Checkout address could not be verified.');
    window.location.assign(url);
  } catch (error) {
    if ((error as { status?: number }).status === 401) window.location.hash = '#team';
    else onError(errorMessage(error));
  }
}

export function PlansDialog({ account, onClose, availability = 'online' }: {
  account?: TeamAccount; onClose: () => void; availability?: 'pending' | 'online' | 'unavailable';
}) {
  const access = useAccess();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState<'pay' | 'restore'>();
  const active = access.mode === 'pro';
  const purchase = account?.plan === 'pro' && account.billing;
  const canActivate = !!import.meta.env.VITE_SWDR_LICENCE_PUBLIC_KEY;
  const close = (open: boolean) => { if (!open) onClose(); };
  async function restore() {
    setError(undefined);
    setNotice(undefined);
    setBusy('restore');
    try {
      setNotice(await restorePurchase() ? 'Pro restored on this device.' : 'No completed purchase on this account. Check the email used at checkout.');
    } catch (cause) {
      if ((cause as { status?: number }).status === 401) { onClose(); window.location.hash = '#team'; }
      else setError(errorMessage(cause));
    } finally { setBusy(undefined); }
  }
  return <Dialog isOpen onOpenChange={close} width="44rem">
    <Layout header={<DialogHeader title="SWDR plans" subtitle="Write for free, offline and without an account. Pro adds tools for development and production." onOpenChange={close} />}
      content={<LayoutContent>
        <VStack gap={3}>
          {active && <Text weight="semibold">SWDR Pro is active on this device.</Text>}
          {access.mode === 'studio' && <Text>Existing Studio access is preserved on this device. You can keep using all your local tools.</Text>}
          <HStack gap={2} wrap="wrap" align="center">
            {account?.billing && !purchase && !active && canActivate && <Button label="Continue to Stripe" variant="primary"
              icon={<Crown size={16} aria-hidden="true" />} isLoading={busy === 'pay'} isDisabled={!!busy}
              onClick={() => { setBusy('pay'); void upgrade(message => { setError(message); setBusy(undefined); }); }} />}
            {access.explore && !active && access.mode !== 'demo' && <Button label="Explore a Pro sample" onClick={() => { onClose(); access.explore?.(); }} />}
            {availability === 'online' && canActivate && (account ?
              <Button label="Restore purchase" onClick={() => void restore()} isDisabled={!!busy} isLoading={busy === 'restore'} />
              : <Button label="Sign in to buy or restore" onClick={() => { onClose(); window.location.hash = '#team'; }} />)}
          </HStack>
          {availability === 'pending' ? <Text role="status">Checking this workspace…</Text> :
            (!canActivate || availability === 'unavailable') ? <Text type="supporting">Local edition. Purchase and licence recovery require a connected SWDR workspace.</Text> :
              account?.billing === false && <Text type="supporting">Checkout is closed on this workspace.</Text>}
          {notice && <Text role="status">{notice}</Text>}
          {error && <Banner status="error" title={error} collapsible={false} />}
          <table className="plans-table">
            <thead><tr><th scope="col">Included tools</th><th scope="col">Free<small>£0</small></th>
              <th scope="col" className="plans-pro">Pro<small>{account?.billing ? 'One payment' : PRO_PRICE + ' proposed'}</small></th></tr></thead>
            <tbody>{ROWS.map(([label, free, paid]) => <tr key={label}><th scope="row">{label}</th><td>{cell(free)}</td><td className="plans-pro">{cell(paid)}</td></tr>)}</tbody>
          </table>
          <Text type="supporting">Pro is a one-time software purchase. Hosting, cloud storage and AI usage may cost extra. Your files stay in the same project format.</Text>
        </VStack>
      </LayoutContent>} />
  </Dialog>;
}

type ConnectorStatus = TeamConnectorStatus & { allowed: boolean };

export function ConnectorDialog({ account, onClose }: { account: TeamAccount; onClose: () => void }) {
  const access = useAccess();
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
            <Text>The connector is part of SWDR Pro.</Text>
            <Button label="Compare plans" variant="primary" size="sm" onClick={() => { onClose(); access.plans(); }} />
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
