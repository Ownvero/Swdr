import { useEffect, useSyncExternalStore } from 'react';
import { verifyLicence } from './licence-proof';

const publicKey = import.meta.env?.VITE_SWDR_LICENCE_PUBLIC_KEY?.trim() ?? '';
const storageKey = 'swdr:pro-licence-v1';
const listeners = new Set<() => void>();
let generation = 0;
let expires = 0;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function update(until = 0) {
  expires = until;
  for (const notify of listeners) notify();
}

function cached() {
  try { return localStorage.getItem(storageKey); } catch { return null; }
}

export function clearLicence(): void {
  generation++;
  try { localStorage.removeItem(storageKey); } catch { /* Storage may be unavailable. */ }
  update();
}

/** A logged-in, same-origin check. A network error or expired session does not erase valid offline proof. */
export async function restorePurchase(): Promise<boolean> {
  const stamp = ++generation;
  const { teamRequest } = await import('./team-client');
  const result = await teamRequest<{ plan: 'free' | 'pro'; licence?: string }>('licence');
  if (stamp !== generation) return expires > Date.now();
  if (result.plan === 'free') {
    clearLicence();
    return false;
  }
  const until = result.licence && await verifyLicence(result.licence, publicKey);
  if (stamp !== generation) return expires > Date.now();
  if (result.plan !== 'pro' || !result.licence || !until) {
    throw new Error('This build could not verify the licence. Your purchase record is unchanged.');
  }
  update(until);
  try { localStorage.setItem(storageKey, result.licence); } catch {
    throw new Error('Pro is active in this tab. Allow browser storage to keep it offline.');
  }
  return true;
}

export function refreshLicence() {
  if (publicKey) void restorePurchase().catch(() => { /* Retry on reconnect or explicit restore. */ });
}

export function useProLicence(): boolean {
  const until = useSyncExternalStore(subscribe, () => expires, () => 0);
  useEffect(() => {
    if (!publicKey) return;
    const read = async (renew = false) => {
      const token = cached();
      if (!token) return;
      const stamp = generation;
      const verified = await verifyLicence(token, publicKey);
      if (stamp !== generation) return;
      update(verified);
      if (renew && navigator.onLine) refreshLicence();
    };
    const changed = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      generation++;
      if (event.newValue) void read();
      else update();
    };
    const reconnect = () => { if (cached()) refreshLicence(); };
    void read(true);
    window.addEventListener('online', reconnect);
    window.addEventListener('storage', changed);
    const timer = window.setInterval(() => {
      if (expires && Date.now() >= expires) update();
    }, 60_000);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', reconnect);
      window.removeEventListener('storage', changed);
    };
  }, []);
  return until > Date.now();
}
