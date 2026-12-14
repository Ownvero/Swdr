import assert from 'node:assert/strict';
import { createHmac, generateKeyPairSync, randomBytes } from 'node:crypto';
import { createServer, request as sendHttp } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import test from 'node:test';
import { Pool } from 'pg';
import mcp from '../api/mcp';
import webhook from '../api/stripe-webhook';
import team from '../api/team';
import { newDocument, newBlock } from '../src/model';
import { createProject } from '../src/workspace/project';
import type { TeamConnectorLink, TeamConnectorStatus, TeamInviteIssued, TeamProject } from '../src/workspace/team-contract';
import { verifyLicence } from '../src/workspace/licence-proof';
import { tokenDigest } from './team-auth';
import { verifyStripeSignature } from './team-billing';
import { schemaStatements } from './team-migrate';

const databaseUrl = process.env.SWDR_TEST_DATABASE_URL;

test('Stripe signatures are checked over the raw body with a time window', () => {
  const body = '{"id":"evt_1"}';
  const t = Math.floor(Date.now() / 1000);
  const v1 = createHmac('sha256', 'whsec_test').update(`${t}.${body}`).digest('hex');
  assert.ok(verifyStripeSignature(body, `t=${t},v1=${v1}`, 'whsec_test'));
  assert.ok(!verifyStripeSignature(body, `t=${t},v1=${v1}`, 'whsec_other'));
  assert.ok(!verifyStripeSignature(`${body} `, `t=${t},v1=${v1}`, 'whsec_test'));
  assert.ok(!verifyStripeSignature(body, `t=${t - 400},v1=${createHmac('sha256', 'whsec_test').update(`${t - 400}.${body}`).digest('hex')}`, 'whsec_test'));
});

test('connector migration revokes broad links and preserves their history on reapply', { skip: !databaseUrl }, async () => {
  const schema = `swdr_mcp_${randomBytes(6).toString('hex')}`;
  const owner = new Pool({ connectionString: databaseUrl, allowExitOnIdle: true });
  const isolated = new Pool({ connectionString: databaseUrl, options: `-c search_path=${schema}`, allowExitOnIdle: true });
  try {
    await owner.query(`CREATE SCHEMA ${schema}`);
    await isolated.query(`CREATE TABLE swdr_mcp_tokens (
      digest text PRIMARY KEY, email text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
      last_used_at timestamptz, revoked_at timestamptz
    )`);
    await isolated.query(`INSERT INTO swdr_mcp_tokens (digest, email, last_used_at)
      VALUES ('old-one', 'writer@plans.test', now()), ('old-two', 'writer@plans.test', NULL)`);
    await isolated.query(schemaStatements());
    const cached = await isolated.query('SELECT * FROM swdr_mcp_tokens ORDER BY digest');
    assert.equal(cached.rowCount, 2);
    assert.ok(cached.rows.every(row => row.revoked_at instanceof Date && row.project_id === null));
    assert.ok(cached.rows[0].last_used_at instanceof Date);
    await isolated.query(schemaStatements());
    assert.deepEqual((await isolated.query('SELECT * FROM swdr_mcp_tokens ORDER BY digest')).rows, cached.rows);
  } finally {
    await isolated.end();
    await owner.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await owner.end();
  }
});

test('plans, Stripe checkout and webhook, password reset by email and the MCP connector', { skip: !databaseUrl }, async t => {
  const db = new Pool({ connectionString: databaseUrl, allowExitOnIdle: true });
  t.after(async () => { await db.end(); });
  // Stand-ins for Stripe and Resend that record what SWDR sends.
  const sent: { checkout?: URLSearchParams; emails: Array<{ to: string[]; text: string; from: string }> } = { emails: [] };
  let checkoutCount = 0;
  const fakes = createServer((request, response) => {
    let body = '';
    request.on('data', chunk => { body += chunk; });
    request.on('end', () => {
      response.setHeader('Content-Type', 'application/json');
      if (request.url === '/v1/checkout/sessions') {
        sent.checkout = new URLSearchParams(body);
        const id = `cs_${++checkoutCount}`;
        response.end(JSON.stringify({ id, currency: 'gbp', amount_subtotal: 9900, url: `https://checkout.stripe.test/${id}` }));
        return;
      }
      if (request.url === '/emails') { sent.emails.push(JSON.parse(body)); response.end(JSON.stringify({ id: 'em_1' })); return; }
      response.statusCode = 404; response.end('{}');
    });
  });
  await new Promise<void>(resolve => fakes.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise<void>(resolve => fakes.close(() => resolve())));
  const fake = `http://127.0.0.1:${(fakes.address() as { port: number }).port}`;
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const verifier = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  Object.assign(process.env, {
    VITE_SWDR_LICENCE_PUBLIC_KEY: verifier,
    SWDR_LICENCE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
    SWDR_TEAM_DATABASE_URL: databaseUrl, SWDR_TEAM_SIGNUP: 'open', STRIPE_SECRET_KEY: 'sk_test_x', SWDR_STRIPE_API: fake, STRIPE_WEBHOOK_SECRET: 'whsec_test',
    RESEND_API_KEY: 're_test', RESEND_FROM: 'SWDR <hello@swdr.test>', SWDR_RESEND_API: fake, SWDR_RECOVERY_KEY: 'owner-recovery-key-0123456789abcdef'
  });
  t.after(() => { for (const key of ['VITE_SWDR_LICENCE_PUBLIC_KEY', 'SWDR_LICENCE_PRIVATE_KEY', 'SWDR_TEAM_DATABASE_URL', 'SWDR_TEAM_SIGNUP', 'STRIPE_SECRET_KEY', 'SWDR_STRIPE_API', 'STRIPE_WEBHOOK_SECRET', 'RESEND_API_KEY', 'RESEND_FROM', 'SWDR_RESEND_API', 'SWDR_RECOVERY_KEY']) delete process.env[key]; });

  const app = createServer((request: IncomingMessage, response: ServerResponse) => {
    if (request.url === '/api/team') void team(request, response);
    else if (request.url?.startsWith('/mcp/')) void mcp(request, response);
    else if (request.url === '/api/stripe-webhook') void webhook(request, response);
    else { response.statusCode = 404; response.end(); }
  });
  await new Promise<void>(resolve => app.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise<void>(resolve => app.close(() => resolve())));
  const origin = `http://127.0.0.1:${(app.address() as { port: number }).port}`;
  let cookie = '';
  const call = async <T>(action: string, body: Record<string, unknown> = {}, jar = cookie) => {
    const response = await fetch(`${origin}/api/team`, { method: 'POST', headers: { 'content-type': 'application/json', origin, ...(jar ? { cookie: jar } : {}) }, body: JSON.stringify({ ...body, action }) });
    const setCookie = response.headers.get('set-cookie');
    const payload = await response.json() as { data?: T; error?: string };
    return { status: response.status, data: payload.data, error: payload.error, cookie: setCookie?.split(';')[0] };
  };

  const email = `pro-${randomBytes(3).toString('hex')}@plans.test`;
  const signed = await call<{ account: { email: string } }>('sign-up', { name: 'Pat Writer', email, password: 'a ferry at dawn 1987' });
  assert.equal(signed.status, 200, signed.error);
  cookie = signed.cookie!;
  const session = await call<{ plan: string; billing: boolean }>('session');
  assert.deepEqual([session.data?.plan, session.data?.billing], ['free', true]);

  assert.equal((await call('licence', {}, '')).status, 401);
  assert.deepEqual((await call('licence', { plan: 'pro', email: 'another@plans.test' })).data, { plan: 'free' });

  // Free: one cloud team project.
  const project = (title: string) => {
    const made = createProject(title, 'film');
    made.documents = [{ ...newDocument('Pilot', 'screenplay'), blocks: [newBlock('scene', 'INT. FERRY OFFICE - NIGHT'), newBlock('action', 'Rain.')] }];
    return made;
  };
  const first = project('First');
  first.kind = 'series';
  first.episodes = [
    { id: 'connector-pilot', title: 'Pilot', synopsis: '', season: 1, number: 1 },
    { id: 'connector-finale', title: 'Finale', synopsis: '', season: 1, number: 2 }
  ];
  first.documents[0].episodeId = first.episodes[0].id;
  const finale = newDocument('Finale', 'screenplay', first.episodes[1].id);
  first.documents.push(finale);
  assert.equal((await call('create', { project: first })).status, 200);
  const secondProject = project('Second');
  const second = await call('create', { project: secondProject });
  assert.equal(second.status, 402);
  assert.match(second.error!, /SWDR Pro — a one-time £99 lifetime upgrade/);
  assert.equal((await call('connector-create')).status, 402);

  // Checkout, then the signed webhook unlocks Pro; a forged webhook does nothing.
  const checkout = await call<{ url: string }>('checkout');
  assert.equal(checkout.data?.url, 'https://checkout.stripe.test/cs_1');
  assert.equal(sent.checkout?.get('mode'), 'payment');
  assert.equal(sent.checkout?.get('client_reference_id'), email);
  assert.equal(sent.checkout?.get('customer_email'), email);
  assert.equal(sent.checkout?.get('line_items[0][price_data][unit_amount]'), '9900');
  assert.equal(sent.checkout?.get('allow_promotion_codes'), 'true');
  assert.equal(sent.checkout?.get('metadata[swdr_product]'), 'lifetime-pro');
  const payment = { id: 'cs_1', mode: 'payment', payment_status: 'paid', client_reference_id: email,
    customer_email: email, amount_total: 9900, currency: 'gbp', payment_intent: 'pi_first', amount_subtotal: 9900, metadata: { plan: 'pro', swdr_product: 'lifetime-pro' } };
  const eventBody = (object: Record<string, unknown>, type = 'checkout.session.completed') => JSON.stringify({ type, livemode: false, data: { object } });
  const deliver = async (object: Record<string, unknown>, type?: string) => {
    const event = eventBody(object, type);
    const time = Math.floor(Date.now() / 1000);
    const signature = `t=${time},v1=${createHmac('sha256', 'whsec_test').update(`${time}.${event}`).digest('hex')}`;
    const result = await fetch(`${origin}/api/stripe-webhook`, { method: 'POST', headers: { 'stripe-signature': signature }, body: event });
    assert.equal(result.status, 200);
    return (await result.json()).outcome as string;
  };
  const forged = await fetch(`${origin}/api/stripe-webhook`, { method: 'POST', headers: { 'stripe-signature': 't=1,v1=00' }, body: eventBody(payment) });
  assert.equal(forged.status, 400);
  assert.equal(await deliver({ ...payment, currency: 'usd' }), 'ignored');
  assert.equal(await deliver({ ...payment, amount_subtotal: 1 }), 'ignored');
  assert.equal(await deliver({ ...payment, payment_intent: null }), 'ignored');
  assert.equal(await deliver({ ...payment, id: 'cs_unrelated' }), 'ignored');
  assert.equal(await deliver({ ...payment, mode: 'subscription' }), 'ignored');
  assert.equal(await deliver({ ...payment, metadata: { plan: 'pro', swdr_product: 'another-product' } }), 'ignored');
  assert.equal(await deliver({ ...payment, customer_email: 'other@plans.test' }), 'ignored');
  assert.equal(await deliver({ ...payment, client_reference_id: 'other@plans.test' }), 'ignored');
  assert.equal(await deliver({ ...payment, payment_status: 'unpaid' }), 'ignored');
  assert.equal(await deliver({ ...payment, payment_status: 'no_payment_required' }), 'ignored');
  assert.equal((await call<{ plan: string }>('session')).data?.plan, 'free');

  // Two recorded checkouts can complete out of order. The first entitlement and its receipt stay stable.
  assert.equal((await call<{ url: string }>('checkout')).data?.url, 'https://checkout.stripe.test/cs_2');
  const newerPayment = { ...payment, id: 'cs_2', payment_intent: 'pi_second' };
  const delivered = await Promise.all([deliver(newerPayment, 'checkout.session.async_payment_succeeded'), deliver(newerPayment)]);
  assert.deepEqual(delivered.sort(), ['ignored', 'upgraded']);
  const receipt = async () => (await db.query('SELECT plan, pro_since, stripe_session FROM swdr_team_users WHERE email = $1', [email])).rows[0];
  const upgraded = await receipt();
  assert.equal(upgraded.stripe_session, 'cs_2');
  assert.equal(await deliver(payment), 'ignored');
  assert.equal(await deliver(newerPayment), 'ignored');
  assert.deepEqual(await receipt(), upgraded);
  assert.equal((await call<{ plan: string }>('session')).data?.plan, 'pro');
  assert.equal((await call('checkout')).status, 409);
  const restored = await call<{ plan: string; licence: string }>('licence');
  assert.equal(restored.data?.plan, 'pro');
  assert.ok(await verifyLicence(restored.data!.licence, verifier));
  assert.equal((await call('create', { project: secondProject })).status, 200);

  // An owner-configured 100% promotion remains a valid one-off checkout.
  const promoEmail = `promo-${randomBytes(3).toString('hex')}@plans.test`;
  const promoAccount = await call('sign-up', { name: 'Promo Writer', email: promoEmail, password: 'an actor at dawn 1987' }, '');
  assert.equal(promoAccount.status, 200, promoAccount.error);
  const promoCheckout = await call<{ url: string }>('checkout', {}, promoAccount.cookie);
  assert.equal(promoCheckout.data?.url, 'https://checkout.stripe.test/cs_3');
  assert.equal(await deliver({ ...payment, id: 'cs_3', payment_intent: null, payment_status: 'no_payment_required', amount_total: 0,
    client_reference_id: promoEmail, customer_email: null, customer_details: { email: promoEmail } }), 'upgraded');
  assert.equal((await call<{ plan: string }>('session', {}, promoAccount.cookie)).data?.plan, 'pro');

  // A racing pair of requests cannot grant Free two project slots.
  const raceEmail = `race-${randomBytes(3).toString('hex')}@plans.test`;
  const race = await call('sign-up', { name: 'Writer', email: raceEmail, password: 'another ticket please 123' }, '');
  assert.equal(race.status, 200, race.error);
  const attempts = await Promise.all(['North', 'South'].map(title => call('create', { project: project(title) }, race.cookie)));
  assert.deepEqual(attempts.map(result => result.status).sort(), [200, 402]);

  // A refund received before its payment cannot allow a later grant or a replay.
  assert.equal((await call('checkout', {}, race.cookie)).status, 200);
  const charge = { payment_intent: 'pi_early', refunded: true, amount: 9900, amount_refunded: 9900 };
  assert.equal(await deliver(charge, 'charge.refunded'), 'recorded');
  const latePayment = { ...payment, id: 'cs_4', client_reference_id: raceEmail, customer_email: raceEmail, payment_intent: 'pi_early' };
  assert.equal(await deliver(latePayment), 'ignored');
  assert.equal(await deliver(latePayment, 'checkout.session.async_payment_succeeded'), 'ignored');
  assert.deepEqual((await call('licence', { email }, race.cookie)).data, { plan: 'free' });

  // A link gives read-only access to the selected project, even for a writer with access to both projects.
  assert.equal((await call('connector-create')).status, 400);
  assert.equal((await call('connector-create', { projectId: 'unavailable-project' })).status, 404);
  const link = await call<TeamConnectorLink>('connector-create', { projectId: first.id });
  assert.equal(link.status, 200, link.error);
  assert.equal(link.data?.projectId, first.id);
  assert.ok(Date.parse(link.data!.expiresAt) - Date.now() > 29 * 86400_000);
  const url = link.data!.url;
  const rpc = async (method: string, params: Record<string, unknown> = {}, id: number | undefined = 1, endpoint = url) => {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) });
    return { status: response.status, body: response.status === 202 ? undefined : await response.json() as {
      result?: { tools?: Array<{ name: string; annotations: { readOnlyHint: boolean } }>; content?: Array<{ text: string }>; protocolVersion?: string; isError?: boolean };
      error?: { code: number };
    } };
  };
  assert.equal((await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude', version: '1' } })).body?.result?.protocolVersion, '2025-06-18');
  assert.equal((await rpc('notifications/initialized', {}, undefined)).status, 202);
  const tools = (await rpc('tools/list')).body?.result?.tools;
  assert.deepEqual(tools?.map(tool => tool.name), ['list_projects', 'read_project', 'read_script', 'read_outline']);
  assert.ok(tools?.every(tool => tool.annotations.readOnlyHint));
  assert.match((await rpc('tools/call', { name: 'list_projects', arguments: {} })).body!.result!.content![0].text, new RegExp(`^First \\(series\\) — id ${first.id}, read-only link$`));
  const status = (await call<TeamConnectorStatus>('connector')).data;
  assert.ok(status?.active && status.lastUsed && status.projectId === first.id);
  await db.query("UPDATE swdr_team_users SET plan = 'free' WHERE email = $1", [email]);
  assert.equal(await deliver(newerPayment), 'ignored');
  assert.equal((await call<{ plan: string }>('session')).data?.plan, 'free');
  assert.equal((await rpc('tools/list')).status, 404);
  await db.query("UPDATE swdr_team_users SET plan = 'pro' WHERE email = $1", [email]);
  const documentId = first.documents[0].id;
  assert.equal((await rpc('tools/call', { name: 'add_to_script' })).body?.error?.code, -32602);
  assert.equal((await call<TeamProject>('open', { projectId: first.id })).data?.version, 1);
  assert.match((await rpc('tools/call', { name: 'read_script', arguments: { projectId: first.id, documentId, scene: '1' } })).body!.result!.content![0].text, /INT\. FERRY OFFICE - NIGHT[\s\S]*Rain\./);
  assert.equal((await rpc('tools/call', { name: 'read_project', arguments: { projectId: secondProject.id } })).body?.result?.isError, true);

  const tooLarge = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ method: 'ping', id: 1, padding: 'x'.repeat(64_000) }) });
  assert.equal(tooLarge.status, 413);
  const chunkedStatus = await new Promise<number | undefined>((resolve, reject) => {
    const request = sendHttp(url, { method: 'POST', headers: { 'content-type': 'application/json' } }, response => {
      response.resume();
      resolve(response.statusCode);
    });
    request.on('error', reject);
    request.write('{"jsonrpc":"2.0","method":"ping","id":1,"padding":"');
    request.write('x'.repeat(64_000));
    request.end('"}');
  });
  assert.equal(chunkedStatus, 413);
  await db.query("UPDATE swdr_mcp_tokens SET expires_at = now() - interval '1 second' WHERE digest = $1", [tokenDigest(url.split('/').pop()!)]);
  assert.equal((await rpc('tools/list')).status, 404);
  assert.equal((await call<TeamConnectorStatus>('connector')).data?.active, false);

  const generated = await Promise.all([first.id, secondProject.id].map(projectId => call<TeamConnectorLink>('connector-create', { projectId })));
  assert.deepEqual(generated.map(result => result.status), [200, 200]);
  const afterReplaceUrls = generated.map(result => result.data!.url);
  const callStatuses = await Promise.all(afterReplaceUrls.map(endpoint => rpc('tools/list', {}, 1, endpoint)));
  assert.deepEqual(callStatuses.map(result => result.status).sort(), [200, 404]);
  await call('connector-revoke');
  assert.deepEqual((await Promise.all(afterReplaceUrls.map(endpoint => rpc('tools/list', {}, 1, endpoint)))).map(result => result.status), [404, 404]);

  const reviewerEmail = `reviewer-${randomBytes(3).toString('hex')}@plans.test`;
  const invite = await call<TeamInviteIssued>('invite', { projectId: first.id, email: reviewerEmail, role: 'reviewer', episodeIds: [first.episodes[0].id] });
  const reviewer = await call('sign-up', { name: 'Reviewer', email: reviewerEmail, password: 'another ferry at midday', invite: invite.data!.token }, '');
  assert.equal(reviewer.status, 200, reviewer.error);
  await db.query("UPDATE swdr_team_users SET plan = 'pro' WHERE email = $1", [reviewerEmail]);
  const reviewerLink = await call<TeamConnectorLink>('connector-create', { projectId: first.id }, reviewer.cookie);
  assert.equal(reviewerLink.status, 200, reviewerLink.error);
  const overview = await rpc('tools/call', { name: 'read_project', arguments: { projectId: first.id } }, 1, reviewerLink.data!.url);
  assert.doesNotMatch(overview.body!.result!.content![0].text, /Finale/);
  const hidden = await rpc('tools/call', { name: 'read_script', arguments: { projectId: first.id, documentId: finale.id } }, 1, reviewerLink.data!.url);
  assert.equal(hidden.body?.result?.isError, true);
  await call('grant', { projectId: first.id, email: reviewerEmail, role: 'reviewer', episodeIds: null });
  const originalScope = await rpc('tools/call', { name: 'read_project', arguments: { projectId: first.id } }, 1, reviewerLink.data!.url);
  assert.doesNotMatch(originalScope.body!.result!.content![0].text, /Finale/);
  await call('grant', { projectId: first.id, email: reviewerEmail, role: null });
  assert.equal((await rpc('tools/list', {}, 1, reviewerLink.data!.url)).status, 404);
  const reinvite = await call<TeamInviteIssued>('invite', { projectId: first.id, email: reviewerEmail, role: 'reviewer', episodeIds: null });
  assert.equal((await call('accept-invite', { token: reinvite.data!.token }, reviewer.cookie)).status, 200);
  assert.equal((await rpc('tools/list', {}, 1, reviewerLink.data!.url)).status, 404);

  // Password reset: an email with a single-use link; no clue for unknown addresses; old sessions end.
  const linkBeforeReset = await call<TeamConnectorLink>('connector-create', { projectId: first.id });
  assert.equal(linkBeforeReset.status, 200, linkBeforeReset.error);
  assert.deepEqual((await call('request-reset', { email: 'nobody@plans.test' }, '')).data, { sent: true });
  assert.equal(sent.emails.length, 0);
  assert.deepEqual((await call('request-reset', { email }, '')).data, { sent: true });
  assert.equal(sent.emails[0].to[0], email);
  assert.equal(sent.emails[0].from, 'SWDR <hello@swdr.test>');
  const token = sent.emails[0].text.match(/#team\?reset=([A-Za-z0-9_-]{43})/)![1];
  assert.equal((await call('reset-password', { token, password: 'short' }, '')).status, 400);
  const reset = await call('reset-password', { token, password: 'a new lamp for the pier' }, '');
  assert.deepEqual(reset.data, { email }, reset.error);
  assert.equal((await call('reset-password', { token, password: 'a new lamp for the pier' }, '')).status, 410);
  assert.equal((await call('session')).status, 401);
  assert.equal((await rpc('tools/list', {}, 1, linkBeforeReset.data!.url)).status, 404);
  assert.equal((await call('sign-in', { email, password: 'a new lamp for the pier' }, '')).status, 200);

  // Without email, the workspace owner's recovery key resets a password.
  assert.equal((await call('recovery-reset', { email, key: 'wrong-key', password: 'the harbour at night' }, '')).status, 401);
  assert.deepEqual((await call('recovery-reset', { email, key: 'owner-recovery-key-0123456789abcdef', password: 'the harbour at night' }, '')).data, { email });
  assert.equal((await call('sign-in', { email, password: 'the harbour at night' }, '')).status, 200);
  assert.equal((await call<{ reset: string }>('config', {}, '')).data?.reset, 'email');

  // Account recovery also restores the lifetime licence. Partial refunds do not cancel software.
  const login = await call('sign-in', { email, password: 'the harbour at night' }, '');
  const renewed = await call<{ licence: string }>('licence', {}, login.cookie);
  assert.ok(await verifyLicence(renewed.data!.licence, verifier));
  const active = await call<TeamConnectorLink>('connector-create', { projectId: first.id }, login.cookie);
  assert.equal(active.status, 200, active.error);
  assert.equal(await deliver({ ...charge, payment_intent: 'pi_second', amount_refunded: 250, refunded: false }, 'charge.refunded'), 'ignored');
  assert.deepEqual(await receipt(), upgraded);
  assert.equal(await deliver({ ...charge, payment_intent: 'pi_second' }, 'charge.refunded'), 'retained');
  assert.equal((await receipt()).stripe_session, 'cs_1');
  const refund = { ...charge, payment_intent: 'pi_first' };
  assert.deepEqual((await Promise.all([deliver(refund, 'charge.refunded'), deliver(refund, 'charge.refunded')])).sort(), ['ignored', 'refunded']);
  assert.deepEqual(await receipt(), { plan: 'free', pro_since: null, stripe_session: null });
  assert.equal(await deliver(payment), 'ignored');
  assert.equal(await deliver(newerPayment), 'ignored');
  assert.deepEqual((await call('licence', {}, login.cookie)).data, { plan: 'free' });
  assert.equal((await rpc('tools/list', {}, 1, active.data!.url)).status, 404);
  assert.equal((await call('open', { projectId: secondProject.id }, login.cookie)).status, 200);
  assert.equal((await call<{ plan: string }>('session', {}, promoAccount.cookie)).data?.plan, 'pro');
});
