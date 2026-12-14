/**
 * The SWDR connector for Claude and ChatGPT: a Model Context Protocol server over Streamable HTTP.
 * Each account can issue one expiring, read-only link to a single team project.
 */
import type { Pool, PoolClient } from 'pg';
import type { TeamAccount, TeamConnectorLink, TeamConnectorStatus } from '../src/workspace/team-contract.js';
import { newToken, TOKEN, tokenDigest } from './team-auth.js';
import { effectivePlan, LIMITS } from './team-billing.js';
import { asObject, TeamFault } from './team-model.js';
import { CONNECTOR_TOOLS, runConnectorTool } from './team-service.js';
import type { TeamAccounts } from './team-service.js';

const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const CONNECTOR_LINK_DAYS = 30;
const CONNECTOR_LOCK = 0x5344_5202;

async function withConnectorLock<T>(pool: Pool, email: string, run: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('SELECT pg_advisory_xact_lock($1, hashtext($2))', [CONNECTOR_LOCK, email]);
    const result = await run(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    db.release();
  }
}

async function revokeActiveLink(db: PoolClient, email: string): Promise<void> {
  await db.query('UPDATE swdr_mcp_tokens SET revoked_at = now() WHERE email = $1 AND revoked_at IS NULL', [email]);
}

function accessKeyVersion(accounts: TeamAccounts, email: string): string | undefined {
  const key = accounts.get(email);
  return key && tokenDigest(key.toString('hex'));
}

export function createConnectorLink(pool: Pool, account: TeamAccount, accounts: TeamAccounts, projectId: string, origin: string): Promise<TeamConnectorLink> {
  return withConnectorLock(pool, account.email, async db => {
    // Membership changes take the project lock before touching the grant.
    await db.query('SELECT id FROM swdr_team_projects WHERE id = $1 FOR KEY SHARE', [projectId]);
    const grant = await db.query<{ episode_ids: string[] | null }>(
      'SELECT episode_ids FROM swdr_team_grants WHERE project_id = $1 AND email = $2 FOR SHARE',
      [projectId, account.email]
    );
    if (!grant.rowCount) throw new TeamFault(404, 'Project unavailable.');
    const password = account.method === 'password' ? await db.query<{ version: string }>(
      "SELECT encode(salt, 'hex') AS version FROM swdr_team_credentials WHERE email = $1",
      [account.email]
    ) : undefined;
    const authVersion = account.method === 'password' ? password?.rows[0]?.version : accessKeyVersion(accounts, account.email);
    if (!authVersion) throw new TeamFault(401, 'Sign in again to create a connector link.');
    const token = newToken();
    await revokeActiveLink(db, account.email);
    const issued = await db.query<{ expires_at: Date }>(
      `INSERT INTO swdr_mcp_tokens (digest, email, project_id, episode_ids, auth_method, auth_version, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, now() + make_interval(days => $7)) RETURNING expires_at`,
      [tokenDigest(token), account.email, projectId, grant.rows[0].episode_ids, account.method, authVersion, CONNECTOR_LINK_DAYS]
    );
    return { url: `${origin}/mcp/${token}`, projectId, expiresAt: issued.rows[0].expires_at.toISOString() };
  });
}

export function revokeConnectorLinks(pool: Pool, email: string): Promise<void> {
  return withConnectorLock(pool, email, db => revokeActiveLink(db, email));
}

interface ConnectorRow {
  email: string;
  project_id: string;
  episode_ids: string[] | null;
  expires_at: Date;
  last_used_at: Date | null;
  auth_method: TeamAccount['method'];
  auth_version: string;
  password_version: string | null;
  plan: string | null;
}

async function activeConnector(db: Pool, accounts: TeamAccounts, email: string | null, digest: string | null): Promise<ConnectorRow | undefined> {
  const result = await db.query<ConnectorRow>(
    `SELECT t.email, t.project_id, t.episode_ids, t.expires_at, t.last_used_at, t.auth_method, t.auth_version,
            encode(c.salt, 'hex') AS password_version, u.plan
     FROM swdr_mcp_tokens t
     JOIN swdr_team_grants g ON g.project_id = t.project_id AND g.email = t.email
     LEFT JOIN swdr_team_credentials c ON c.email = t.email
     LEFT JOIN swdr_team_users u ON u.email = t.email
     WHERE (t.email = $1 OR t.digest = $2) AND t.revoked_at IS NULL AND t.expires_at > now()`,
    [email, digest]
  );
  const row = result.rows[0];
  if (!row || !row.auth_version || !LIMITS[effectivePlan(row.plan)].connector) return undefined;
  const current = row.auth_method === 'password' ? row.password_version : accessKeyVersion(accounts, row.email);
  return current === row.auth_version ? row : undefined;
}

export async function connectorStatus(db: Pool, email: string, accounts: TeamAccounts): Promise<TeamConnectorStatus> {
  const row = await activeConnector(db, accounts, email, null);
  if (!row) return { active: false };
  return { active: true, projectId: row.project_id, expiresAt: row.expires_at.toISOString(),
    ...(row.last_used_at ? { lastUsed: row.last_used_at.toISOString() } : {}) };
}

interface ConnectorAccess {
  email: string;
  projectId: string;
  episodeIds: string[] | null;
}

export async function connectorAccount(db: Pool, token: unknown, accounts: TeamAccounts): Promise<ConnectorAccess> {
  if (typeof token !== 'string' || !TOKEN.test(token)) throw new TeamFault(404, 'Unknown connector link.');
  const digest = tokenDigest(token);
  const access = await activeConnector(db, accounts, null, digest);
  const inactive = () => new TeamFault(404, 'This connector link is unavailable. Create a new one in SWDR.');
  if (!access) throw inactive();
  const seen = await db.query(
    'UPDATE swdr_mcp_tokens SET last_used_at = now() WHERE digest = $1 AND revoked_at IS NULL AND expires_at > now()', [digest]
  );
  if (seen.rowCount !== 1) throw inactive();
  return { email: access.email, projectId: access.project_id, episodeIds: access.episode_ids };
}

interface Rpc { id?: string | number | null; method: string; params?: Record<string, unknown> }

/** Answers one JSON-RPC message; undefined for notifications, which get no reply. */
export async function handleMcp(pool: Pool, access: ConnectorAccess, message: Rpc): Promise<Record<string, unknown> | undefined> {
  const reply = (result: unknown) => ({ jsonrpc: '2.0', id: message.id ?? null, result });
  const fail = (code: number, text: string) => ({ jsonrpc: '2.0', id: message.id ?? null, error: { code, message: text } });
  if (message.id === undefined || message.method.startsWith('notifications/')) return undefined;
  switch (message.method) {
    case 'initialize': {
      const asked = String(message.params?.protocolVersion ?? '');
      return reply({
        protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'swdr', title: 'SWDR', version: '1.0.0' },
        instructions: 'This link provides read-only access to one SWDR project. Use list_projects first, then read_project to find script IDs. Scripts are Fountain screenplay text.'
      });
    }
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({ tools: CONNECTOR_TOOLS.map(tool => ({ ...tool, annotations: { readOnlyHint: true, destructiveHint: false } })) });
    case 'tools/call': {
      const name = String(message.params?.name ?? '');
      if (!CONNECTOR_TOOLS.some(tool => tool.name === name)) return fail(-32602, `Unknown tool ${name}.`);
      try {
        const args = asObject(message.params?.arguments ?? {}, 'connector arguments');
        const text = await runConnectorTool(pool, access, name, args);
        return reply({ content: [{ type: 'text', text }] });
      } catch (error) {
        // Tool problems go back to the model as results it can act on, not protocol errors.
        return reply({ content: [{ type: 'text', text: error instanceof TeamFault ? error.message : 'SWDR could not complete that.' }], isError: true });
      }
    }
    default:
      return fail(-32601, `Method not found: ${message.method}`);
  }
}
