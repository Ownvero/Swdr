/** A renewable proof of a lifetime purchase. Has no authority over the team API. */
export const LICENCE_DURATION = 90 * 86400_000;
export const LICENCE_SCOPE = 'swdr-local-pro-v1';

function decode(encoded: string) {
  const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** The trust anchor is pinned at build time, never supplied by a token or an API response. */
export async function verifyLicence(token: string, publicKey: string, now = Date.now()): Promise<number | undefined> {
  if (!publicKey || !token || token.length > 1024) return;
  try {
    const [body, signature, extra] = token.split('.');
    if (extra !== undefined || !/^[A-Za-z0-9_-]+$/.test(body) || !/^[A-Za-z0-9_-]{86}$/.test(signature)) return;
    const key = await crypto.subtle.importKey('spki', decode(publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    if (!await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, decode(signature), new TextEncoder().encode(body))) return;
    const { scope, subject, issued, expires } = JSON.parse(new TextDecoder().decode(decode(body)));
    if (scope !== LICENCE_SCOPE || typeof subject !== 'string' || !/^[\da-f]{64}$/.test(subject)
      || !Number.isSafeInteger(issued) || !Number.isSafeInteger(expires)
      || issued > now + 300_000 || now >= expires || expires !== issued + LICENCE_DURATION) return;
    return expires;
  } catch {
    // Malformed, unsupported or unverifiable proofs never grant local Pro features.
    return;
  }
}
