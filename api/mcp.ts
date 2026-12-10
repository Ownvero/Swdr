import type { IncomingMessage, ServerResponse } from 'node:http';
import { TOKEN } from '../server/team-auth.js';
import { getPool } from '../server/team-db.js';
import { connectorAccount, handleMcp } from '../server/team-mcp.js';
import { ensureSchema } from '../server/team-migrate.js';
import { asObject, TeamFault } from '../server/team-model.js';
import { readAccounts } from '../server/team-service.js';

const MAX_BODY_BYTES = 64_000;
const MAX_BATCH_MESSAGES = 16;
type ConnectorRequest = IncomingMessage & { body?: unknown; query?: Record<string, string | string[]> };

async function connectorBody(req: ConnectorRequest): Promise<unknown> {
  const limit = () => new TeamFault(413, 'The connector request is too large.');
  if (Number(req.headers['content-length']) > MAX_BODY_BYTES) throw limit();
  let body = req.body;
  if (body === undefined) {
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      bytes += buffer.length;
      if (bytes > MAX_BODY_BYTES) {
        req.resume();
        throw limit();
      }
      chunks.push(buffer);
    }
    body = Buffer.concat(chunks).toString('utf8');
  }
  if (Buffer.byteLength(typeof body === 'string' ? body : JSON.stringify(body)) > MAX_BODY_BYTES) throw limit();
  return typeof body === 'string' ? JSON.parse(body) : body;
}

/**
 * The SWDR connector for Claude and ChatGPT (Model Context Protocol, Streamable HTTP, JSON responses).
 * Reached at /mcp/<personal link>; the link identifies the account and can be revoked in SWDR.
 */
export default async function handler(req: ConnectorRequest, res: ServerResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method !== 'POST') {
    // No server-initiated stream: every reply comes back on its POST.
    res.statusCode = req.method === 'GET' || req.method === 'DELETE' ? 405 : 404;
    res.setHeader('Allow', 'POST');
    res.end(JSON.stringify({ error: 'Use POST.' }));
    return;
  }
  try {
    const url = new URL(req.url ?? '/', 'http://local');
    const token = (Array.isArray(req.query?.token) ? req.query?.token[0] : req.query?.token) ?? url.searchParams.get('token') ?? url.pathname.split('/').pop();
    if (typeof token !== 'string' || !TOKEN.test(token)) throw new TeamFault(404, 'Unknown connector link.');
    const parsed = await connectorBody(req);
    const batch = Array.isArray(parsed);
    const messages = batch ? parsed : [parsed];
    if (!messages.length || messages.length > MAX_BATCH_MESSAGES) throw new TeamFault(400, 'Invalid connector batch size.');
    const requests = messages.map(message => {
      const { id, method, jsonrpc, params } = asObject(message, 'connector message');
      const scalarId = typeof id === 'string' || typeof id === 'number';
      if (jsonrpc !== '2.0' || typeof method !== 'string' || (id != null && !scalarId)) {
        throw new TeamFault(400, 'Invalid connector message.');
      }
      return { id: scalarId ? id : id === null ? null : undefined, method,
        params: params === undefined ? undefined : asObject(params, 'connector parameters') };
    });
    const pool = getPool();
    await ensureSchema(pool);
    const access = await connectorAccount(pool, token, readAccounts(process.env.SWDR_TEAM_ACCOUNTS));
    const replies = (await Promise.all(requests.map(message => handleMcp(pool, access, message)))).filter(Boolean);
    if (!replies.length) { res.statusCode = 202; res.end(); return; }
    res.end(JSON.stringify(batch ? replies : replies[0]));
  } catch (error) {
    res.statusCode = error instanceof TeamFault ? error.status : error instanceof SyntaxError ? 400 : 503;
    if (!(error instanceof TeamFault)) console.error('SWDR connector request failed');
    res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32000, message: error instanceof TeamFault ? error.message : 'SWDR is unavailable right now.' } }));
  }
}
