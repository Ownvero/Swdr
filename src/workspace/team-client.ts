import { useCallback, useEffect, useRef, useState } from 'react';
import { episodeDocument, mergeTeamProjects, toVisibleProject } from '../../server/team-model';
import { newId } from '../model';
import type { Project } from '../model';
import { readWorkspaceCache, removeWorkspaceCache, removeWorkspaceCacheWhen, writeWorkspaceCache } from './database';
import type { TeamProject, TeamResponse } from './team-contract';

const RECORD_KEY = 'team/current';
const CACHE_WINDOW = 12 * 3600000;
const ACCESS_CHANNEL = 'swdr:team-access';

type AccessNotice = { type: 'signed-out' } | { type: 'revoked'; projectId: string; email: string };

function announce(notice: AccessNotice): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(ACCESS_CHANNEL);
  channel.postMessage(notice);
  channel.close();
}

export type TeamLocalStatus = 'saved' | 'saving' | 'error';
export type TeamServerStatus = 'synced' | 'pending' | 'syncing' | 'offline' | 'conflict' | 'denied' | 'error';

export class TeamRequestError extends Error {
  public readonly latest?: TeamProject;
  public readonly conflicts?: string[];

  constructor(public readonly status: number, response: TeamResponse<unknown>) {
    super(response.error ?? 'The team request failed.');
    this.latest = response.latest;
    this.conflicts = response.conflicts;
  }
}

export async function teamRequest<T>(action: string, body: Record<string, unknown> = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api/team', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, action }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000)
    });
  } catch {
    throw new TeamRequestError(0, { error: 'SWDR is offline. Saved local team edits are queued.' });
  }
  let payload: TeamResponse<T>;
  try {
    payload = await response.json() as TeamResponse<T>;
  } catch {
    throw new TeamRequestError(response.status, { error: 'The private team route is not available on this server.' });
  }
  if (!response.ok || payload.data === undefined) throw new TeamRequestError(response.status, payload);
  return payload.data;
}

interface PendingSave {
  operationId: string;
  version: number;
  project: Project;
}

interface TeamCache {
  verifiedAt: number;
  head: TeamProject;
  draft?: Project;
  pending?: PendingSave;
  conflict?: { latest: TeamProject; paths: string[] };
}

function hasPendingEdits(cache?: TeamCache): boolean {
  return Boolean(cache?.draft || cache?.pending || cache?.conflict);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'The team request failed.';
}

function sameScope(left: TeamProject, right: TeamProject): boolean {
  const a = left.grant;
  const b = right.grant;
  return Array.isArray(a.episodeIds) === Array.isArray(b.episodeIds)
    && (a.episodeIds ?? []).length === (b.episodeIds ?? []).length
    && a.episodeIds?.every(id => b.episodeIds?.includes(id)) !== false;
}

function sameAccess(left: TeamProject, right: TeamProject): boolean {
  return left.grant.email === right.grant.email && left.grant.role === right.grant.role && sameScope(left, right);
}

/** Never replay an operation under a different grant. Surviving unsent work
 * stays local and read-only until the user resolves it. */
export function recoverTeamAccess(previous: TeamCache, remote: TeamProject): TeamCache {
  const next = { head: remote, verifiedAt: Date.now() };
  const local = previous.draft ?? previous.pending?.project;
  if (!local || local.id !== remote.project.id || previous.head.grant.email !== remote.grant.email) return next;
  let draft = local;
  if (!sameScope(previous.head, remote)) {
    // Start from the newly authorised projection, dropping old metadata, assets
    // and snapshots. Only retain changed scripts still present in that scope.
    let hasEdit = false;
    const documents = remote.project.documents.map(document => {
      const changed = local.documents.find(item => item.id === document.id && item.episodeId === document.episodeId);
      const base = previous.head.project.documents.find(item => item.id === document.id);
      if (!changed || !base || JSON.stringify(changed) === JSON.stringify(base)) return document;
      hasEdit = true;
      return remote.grant.episodeIds === null ? changed : episodeDocument(changed);
    });
    if (!hasEdit) return next;
    draft = { ...remote.project, documents };
  }
  return { ...next, draft, conflict: { latest: remote, paths: ['access'] } };
}

// A cached project can predate the current projection rules. Reapply them
// before any offline render, including a pending operation or a conflict.
function filteredCache(saved: TeamCache): TeamCache {
  const { grant } = saved.head;
  if (grant.episodeIds === null) return saved;
  const project = (value: Project) => toVisibleProject(value, grant);
  return {
    verifiedAt: saved.verifiedAt,
    head: { ...saved.head, project: project(saved.head.project) },
    ...(saved.draft && { draft: project(saved.draft) }),
    ...(saved.pending && { pending: { ...saved.pending, project: project(saved.pending.project) } }),
    ...(saved.conflict && { conflict: { ...saved.conflict,
      latest: { ...saved.conflict.latest, project: project(saved.conflict.latest.project) } } })
  };
}

export function useTeamDraft(onSessionEnd: () => void) {
  const [state, setState] = useState<TeamCache>();
  const [localStatus, setLocalStatus] = useState<TeamLocalStatus>('saved');
  const [serverStatus, setServerStatus] = useState<TeamServerStatus>('synced');
  const [message, setMessage] = useState<string>();
  const cache = useRef<TeamCache | undefined>(undefined);
  const writes = useRef(Promise.resolve());
  // The editor coalesces a burst of typing. Replacing the live document
  // mid-word can move the caret, even when the server merged both edits.
  const pendingDraft = useRef<(() => void) | undefined>(undefined);
  const afterTyping = useRef<(() => void) | undefined>(undefined);
  const [typing, setTyping] = useState(false);
  const onPendingDraft = useCallback((flush?: () => void) => {
    pendingDraft.current = flush;
    setTyping(Boolean(flush));
    if (!flush) {
      afterTyping.current?.();
      afterTyping.current = undefined;
    }
  }, []);
  const busy = useRef(false);
  const signingOut = useRef(false);
  const generation = useRef(0);
  const mount = useRef(true);

  useEffect(() => {
    mount.current = true;
    return () => { mount.current = false; };
  }, []);

  const persist = useCallback((next?: TeamCache): Promise<void> => {
    cache.current = next;
    setState(next);
    setLocalStatus('saving');
    const write = writes.current.catch(() => undefined).then(() => next
      ? writeWorkspaceCache(RECORD_KEY, next)
      : removeWorkspaceCache(RECORD_KEY));
    writes.current = write;
    void write.then(() => {
      if (mount.current && writes.current === write) setLocalStatus('saved');
    }, () => {
      if (mount.current && writes.current === write) setLocalStatus('error');
    });
    return write;
  }, []);

  const withdraw = useCallback((notice: AccessNotice) => {
    generation.current++;
    pendingDraft.current = undefined;
    afterTyping.current?.();
    afterTyping.current = undefined;
    setTyping(false);
    if (notice.type === 'signed-out') onSessionEnd();
    setServerStatus('denied');
    void persist(undefined).catch(() => setMessage('Team access ended. Clear the team cache on this device before sharing it.'));
  }, [onSessionEnd, persist]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(ACCESS_CHANNEL);
    channel.onmessage = ({ data }: MessageEvent<AccessNotice>) => {
      const active = cache.current?.head;
      if (data.type === 'signed-out' || (data.type === 'revoked' && active?.project.id === data.projectId
          && active.grant.email === data.email)) {
        withdraw(data);
        setMessage(data.type === 'signed-out' ? 'Signed out in another tab.' : 'Project unavailable.');
      }
    };
    return () => channel.close();
  }, [withdraw]);

  const changeAccess = useCallback((previous: TeamCache, remote: TeamProject) => {
    const next = recoverTeamAccess(previous, remote);
    setMessage('Your project access changed.');
    setServerStatus(next.conflict ? 'conflict' : 'synced');
    return persist(next);
  }, [persist]);

  const flush = useCallback(async () => {
    const opening = cache.current;
    if (!opening || busy.current || signingOut.current) return;
    if (pendingDraft.current && opening.draft) return;
    if (!navigator.onLine) {
      setServerStatus('offline');
      return;
    }
    busy.current = true;
    const stamp = generation.current;
    try {
      if (opening.conflict || (!opening.pending && !opening.draft)) {
        const remote = await teamRequest<TeamProject>('open', { projectId: opening.head.project.id });
        if (!mount.current || generation.current !== stamp) return;
        const current = cache.current;
        if (!current) return;
        if (remote.grant.email !== current.head.grant.email) {
          withdraw({ type: 'signed-out' });
          setMessage('Your signed-in account changed. Reopen the team workspace.');
          return;
        }
        if (!sameAccess(current.head, remote)) {
          pendingDraft.current?.();
          void changeAccess(cache.current ?? current, remote);
          return;
        }
        if (current.conflict) {
          if (current.conflict.latest.version !== remote.version) {
            void persist({ ...current, conflict: { ...current.conflict, latest: remote }, verifiedAt: Date.now() });
          }
          setServerStatus('conflict');
          return;
        }
        if (current.draft || current.pending || pendingDraft.current) return;
        if (current.head.version !== remote.version) void persist({ head: remote, verifiedAt: Date.now() });
        setServerStatus('synced');
        setMessage(undefined);
        return;
      }
      const pending = opening.pending ?? {
        operationId: newId(), version: opening.head.version, project: opening.draft!
      };
      if (!opening.pending) {
        setServerStatus('pending');
        await persist({ ...opening, pending });
      } else {
        await writes.current;
      }
      if (!mount.current || generation.current !== stamp) return;
      setServerStatus('syncing');
      const updated = await teamRequest<TeamProject>('save', {
        projectId: opening.head.project.id, ...pending,
        expectedEmail: opening.head.grant.email, expectedRole: opening.head.grant.role, expectedEpisodeIds: opening.head.grant.episodeIds
      });
      // Only one request can be in flight. If typing resumed during a save,
      // let the editor submit those words before reconciling its acknowledgement.
      if (pendingDraft.current && sameAccess(opening.head, updated)) {
        await new Promise<void>(resolve => { afterTyping.current = resolve; });
      }
      if (!mount.current || generation.current !== stamp) return;
      const current = cache.current;
      if (!current) return;
      const outstanding = current.draft && current.draft !== pending.project;
      if (outstanding && current.draft && sameAccess(current.head, updated)) {
        const merge = mergeTeamProjects(pending.project, current.draft, updated.project);
        if (merge.conflicts.length) {
          void persist({ ...current, pending: undefined, conflict: { latest: updated, paths: merge.conflicts } });
          setServerStatus('conflict');
          setMessage('An edit overlaps a change from another writer.');
        } else {
          void persist({ head: updated, draft: merge.project, verifiedAt: Date.now() });
          setServerStatus('pending');
          setMessage(undefined);
        }
      } else {
        void persist({ head: updated, verifiedAt: Date.now() });
        setServerStatus('synced');
        setMessage(undefined);
      }
    } catch (error) {
      if (!mount.current || generation.current !== stamp) return;
      if (error instanceof TeamRequestError && error.latest) pendingDraft.current?.();
      const current = cache.current;
      setMessage(errorMessage(error));
      if (error instanceof TeamRequestError) {
        if ((error.status === 403 || error.status === 409) && current && error.latest && !sameAccess(current.head, error.latest)) {
          void changeAccess(current, error.latest);
        } else if (error.status === 401 || error.status === 403 || error.status === 404) {
          const notice: AccessNotice = error.status === 401 ? { type: 'signed-out' }
            : { type: 'revoked', projectId: opening.head.project.id, email: opening.head.grant.email };
          withdraw(notice);
          announce(notice);
        } else if (error.status === 409 && current && error.latest) {
          void persist({ ...current, conflict: { latest: error.latest, paths: error.conflicts ?? ['project'] } });
          setServerStatus('conflict');
        } else {
          // The server definitively refused the pending operation. A corrected
          // draft must be able to replace it on the next sync.
          if (error.status === 422 && current?.pending) {
            void persist({ ...current, pending: undefined, draft: current.draft ?? current.pending.project });
          }
          setServerStatus(error.status === 0 ? 'offline' : 'error');
        }
      } else {
        setServerStatus('error');
      }
    } finally {
      busy.current = false;
    }
  }, [changeAccess, persist, withdraw]);

  // Sync faster while collaborators are active, slower when alone, and rarely in a background tab.
  const pace = useRef(1750);
  const setPace = useCallback((ms: number) => { pace.current = ms; }, []);
  useEffect(() => {
    let timer = 0;
    const loop = () => {
      timer = window.setTimeout(() => { void flush(); loop(); }, document.visibilityState === 'hidden' ? 6000 : pace.current);
    };
    loop();
    window.addEventListener('online', flush);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', flush);
    };
  }, [flush]);

  const open = useCallback(async (projectId: string, email: string, initial?: TeamProject) => {
    if (signingOut.current) return;
    let stamp = generation.current;
    const old = await readWorkspaceCache<TeamCache>(RECORD_KEY);
    try {
      const remote = initial ?? await teamRequest<TeamProject>('open', { projectId });
      if (generation.current !== stamp) return;
      if (remote.grant.email !== email) throw new TeamRequestError(401, { error: 'The signed-in account changed.' });
      stamp = ++generation.current;
      if (old?.head.project.id === projectId && old.head.grant.email === email && hasPendingEdits(old)) {
        if (!sameAccess(old.head, remote)) return await changeAccess(old, remote);
        await persist({ ...filteredCache(old), verifiedAt: Date.now() });
        setServerStatus(old.conflict ? 'conflict' : 'pending');
      } else {
        await persist({ verifiedAt: Date.now(), head: remote });
        setServerStatus('synced');
      }
      setMessage(undefined);
    } catch (error) {
      if (generation.current !== stamp) return;
      if (old?.head.project.id === projectId && old.head.grant.email === email && error instanceof TeamRequestError && error.status === 0
        && old.verifiedAt > Date.now() - CACHE_WINDOW) {
        generation.current++;
        await persist(filteredCache(old));
        setServerStatus('offline');
        return;
      }
      if (old?.head.project.id === projectId && error instanceof TeamRequestError
        && (error.status === 401 || error.status === 403 || error.status === 404)) {
        generation.current++;
        await persist(undefined);
        announce({ type: 'revoked', projectId, email });
      }
      throw error;
    }
  }, [changeAccess, persist]);

  const resume = useCallback(async (email?: string) => {
    const stamp = generation.current;
    const saved = await readWorkspaceCache<TeamCache>(RECORD_KEY);
    if (stamp !== generation.current || !saved) return undefined;
    if ((email && saved.head.grant.email !== email) || saved.verifiedAt <= Date.now() - CACHE_WINDOW) {
      await persist(undefined);
      return undefined;
    }
    await open(saved.head.project.id, saved.head.grant.email);
    return cache.current?.head.grant.email;
  }, [open, persist]);

  const close = useCallback(async () => {
    pendingDraft.current?.();
    if (hasPendingEdits(cache.current)) {
      throw new Error('This draft has pending edits. Sync or resolve them before opening another team project.');
    }
    generation.current++;
    await persist(undefined);
  }, [persist]);

  const signOut = useCallback(async (endSession: () => Promise<null>, deleting = false) => {
    if (signingOut.current) throw new Error('Sign-out is already in progress.');
    pendingDraft.current?.();
    const pendingMessage = 'Sync or recover pending edits in the team workspace or the other SWDR tab before signing out.';
    if (hasPendingEdits(cache.current)) throw new Error(pendingMessage);
    signingOut.current = true;
    generation.current++;
    try {
      let removed: boolean;
      try {
        await writes.current;
        removed = await removeWorkspaceCacheWhen<TeamCache>(RECORD_KEY, saved => !hasPendingEdits(saved));
      } catch {
        throw new Error('SWDR could not check the saved team draft. Reopen the team workspace and try signing out again.');
      }
      if (!removed || hasPendingEdits(cache.current)) throw new Error(pendingMessage);
      cache.current = undefined;
      setState(undefined);
      setLocalStatus('saved');
      setMessage(undefined);
      try {
        await endSession();
        announce({ type: 'signed-out' });
      } catch (error) {
        if (deleting) throw error;
        throw new Error('SWDR could not confirm sign-out. Check your connection and try again.');
      }
    } finally {
      signingOut.current = false;
    }
  }, []);

  const forget = useCallback(async () => {
    generation.current++;
    await persist(undefined);
    setMessage(undefined);
  }, [persist]);

  const edit = useCallback((mutation: Project | ((project: Project) => Project)) => {
    const active = cache.current;
    if (!active || !['owner', 'editor'].includes(active.head.grant.role) || active.conflict) return;
    const base = active.draft ?? active.head.project;
    const draft = typeof mutation === 'function' ? mutation(base) : mutation;
    if (draft === base || draft.id !== base.id) return;
    void persist({ ...active, draft });
    setServerStatus(navigator.onLine ? 'pending' : 'offline');
  }, [persist]);

  const acceptServer = useCallback((head: TeamProject) => {
    if (cache.current?.head.project.id !== head.project.id || !sameAccess(cache.current.head, head)) return;
    generation.current++;
    void persist({ head, verifiedAt: Date.now() });
    setServerStatus('synced');
    setMessage(undefined);
  }, [persist]);

  const resolve = useCallback((decision: 'server' | 'stash') => {
    const active = cache.current;
    if (!active?.conflict) return;
    const { latest } = active.conflict;
    const existing = active.draft ?? active.pending?.project;
    if (decision === 'stash' && existing && ['owner', 'editor'].includes(latest.grant.role)) {
      const stamp = new Date().toISOString();
      const stashes = existing.documents.flatMap(document => {
        const latestDocument = latest.project.documents.find(item => item.id === document.id);
        const previous = active.head.project.documents.find(item => item.id === document.id);
        if (!latestDocument || JSON.stringify(previous) === JSON.stringify(document)) return [];
        return [{
          id: newId(), kind: 'stash' as const, label: 'Recovered offline edit', createdAt: stamp,
          document: { ...structuredClone(document), revisionId: newId() }
        }];
      });
      if (stashes.length) {
        void persist({
          head: latest, verifiedAt: Date.now(),
          draft: { ...latest.project, snapshots: [...latest.project.snapshots, ...stashes] }
        });
        setServerStatus('pending');
        setMessage('Your version is available in the draft history.');
        return;
      }
    }
    if (decision === 'stash') {
      setMessage('This conflict has no changed script to stash.');
    }
    if (decision === 'server') {
      void persist({ head: latest, verifiedAt: Date.now() });
      setServerStatus('synced');
      setMessage(undefined);
    }
  }, [persist]);

  const visibleLocalStatus: TeamLocalStatus = typing ? 'saving' : localStatus;
  const visibleServerStatus: TeamServerStatus = typing && serverStatus === 'synced' ? 'pending' : serverStatus;
  return {
    state, localStatus: visibleLocalStatus, serverStatus: visibleServerStatus, onPendingDraft,
    message, open, resume, close, signOut, forget, edit, acceptServer, resolve, flush, setPace
  };
}
