import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { choose, expect, loadDemo, manuscript, test } from './support/browser';
import { startTeamServer } from './support/team-server';
import type { TeamServer } from './support/team-server';

// The AI partner end to end against a stand-in OpenAI-compatible provider (as a self-hosted fine-tuned
// model would be), through the real /api/team handler and PostgreSQL. Requires `npm run build`.

let server: TeamServer;
let provider: Server;
const providerRequests: Array<{ model: string; max_tokens: number; messages: Array<{ role: string; content: string }> }> = [];
test.beforeAll(async () => {
  test.setTimeout(120_000);
  provider = createServer((request, response) => {
    if (request.url === '/v1/models') { response.end(JSON.stringify({ data: [{ id: 'house-voice', pricing: { prompt: '0', completion: '0' } }] })); return; }
    const chunks: Buffer[] = [];
    request.on('data', chunk => chunks.push(chunk));
    request.on('end', () => {
      providerRequests.push(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      response.setHeader('Content-Type', 'text/event-stream');
      const pieces = providerRequests.at(-1)!.messages.at(-1)!.content.includes('Reader report')
        ? ['A reversal [S1] and an unsupported claim [S999].']
        : ['NORA\n', 'The last boat ', 'never left.\n\n', 'She pockets the ticket.'];
      for (const piece of pieces) response.write(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
      response.end('data: [DONE]\n\n');
    });
  });
  await new Promise<void>(resolve => provider.listen(0, '127.0.0.1', resolve));
  process.env.SWDR_AI_CUSTOM_BASE_URL = `http://127.0.0.1:${(provider.address() as { port: number }).port}/v1`;
  process.env.SWDR_AI_CUSTOM_LABEL = 'House voice';
  process.env.SWDR_AI_DAILY_CENTS = '30';
  process.env.SWDR_AI_RESERVATIONS = JSON.stringify({ 'custom:house-voice': 10, 'mine-openrouter:house-voice': 10 });
  process.env.SWDR_AI_OPENROUTER_BASE_URL = process.env.SWDR_AI_CUSTOM_BASE_URL;
  server = await startTeamServer({ tls: true, signup: 'open' });
});
test.afterAll(async () => {
  delete process.env.SWDR_AI_CUSTOM_BASE_URL;
  delete process.env.SWDR_AI_CUSTOM_LABEL;
  delete process.env.SWDR_AI_DAILY_CENTS;
  delete process.env.SWDR_AI_RESERVATIONS;
  delete process.env.SWDR_AI_OPENROUTER_BASE_URL;
  await server?.stop();
  await new Promise<void>(resolve => provider?.close(() => resolve()));
});

test('the AI partner streams a scene continuation from the chosen model and inserts it into the script', async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', baseURL: server.origin, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  const faults: string[] = [];
  page.on('pageerror', error => faults.push(error.message));
  try {
    await loadDemo(page);
    // Signed out: the partner explains how to start.
    await page.getByRole('button', { name: 'Resume screenplay' }).click();
    await page.getByRole('button', { name: 'AI partner' }).click();
    const dialog = page.getByRole('dialog', { name: 'AI partner' });
    await expect(dialog.getByText('Sign in to use the AI partner')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.goto('/#team');
    await page.getByRole('tab', { name: 'Create account' }).click();
    await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Writer');
    await page.getByRole('textbox', { name: 'Email' }).fill('ada@ai.test');
    await page.getByRole('textbox', { name: 'Password' }).fill('the lamp keeps turning');
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Team projects' })).toBeVisible();

    await page.goto('/');
    await page.getByRole('button', { name: 'Resume screenplay' }).click();
    const editor = manuscript(page);
    await editor.locator('.swdr-el-dialogue').last().click();
    await page.getByRole('button', { name: 'AI partner' }).click();
    // One connected model: nothing to choose, so no picker.
    await expect(dialog.getByRole('button', { name: 'Review request' })).toBeEnabled();
    await expect(dialog.getByRole('combobox', { name: 'Model' })).toHaveCount(0);
    await expect(dialog.getByRole('tab', { name: 'Write the script' })).toHaveAttribute('aria-selected', 'true');
    await dialog.getByRole('button', { name: 'Continue scene', exact: true }).click();
    await dialog.getByRole('textbox', { name: 'Direction for the AI partner' }).fill('quieter');
    await dialog.getByRole('button', { name: 'Review request' }).click();
    const review = dialog.getByRole('region', { name: 'Review AI request' });
    await expect(review.getByText('House voice · house-voice')).toBeVisible();
    await expect(review.getByText('Workspace AI account')).toBeVisible();
    await expect(review.getByText(/Reserve 10¢ from 30¢/)).toBeVisible();
    await expect(review.getByText('quieter', { exact: true })).toBeVisible();
    const projectContext = await review.getByRole('textbox', { name: 'Project context' }).inputValue();
    expect(projectContext).toContain('Current scene');
    expect(providerRequests).toEqual([]);
    await review.getByRole('button', { name: 'Cancel' }).click();
    await expect(review).toHaveCount(0);
    expect(providerRequests).toEqual([]);
    await dialog.getByRole('button', { name: 'Review request' }).click();
    await review.getByRole('button', { name: 'Send to AI' }).click();
    await expect(dialog.getByRole('region', { name: 'AI partner response' })).toContainText('The last boat never left.');
    expect(providerRequests.map(item => item.model)).toEqual(['house-voice']);
    expect(providerRequests[0].messages[0].content).not.toContain(projectContext);
    expect(providerRequests[0].messages.at(-1)!.role).toBe('user');
    expect(providerRequests[0].messages.at(-1)!.content).toContain(projectContext);
    expect(providerRequests[0].max_tokens).toBe(2048);
    await expect(editor).not.toContainText('The last boat never left.');
    await expect(dialog.getByRole('checkbox', { name: /She pockets/ })).toBeChecked();
    if (process.env.SWDR_SCREENSHOTS) await page.screenshot({ path: `${process.env.SWDR_SCREENSHOTS}/ai-partner.png` });
    await dialog.getByRole('button', { name: 'Insert into script' }).click();
    await expect(editor).toContainText('The last boat never left.');
    await expect(editor).toContainText('She pockets the ticket.');

    await editor.press('Control+z');
    await expect(editor).not.toContainText('The last boat never left.');
    await expect(editor).not.toContainText('She pockets the ticket.');
    await editor.press('Control+Shift+z');
    await expect(editor).toContainText('She pockets the ticket.');

    // Connecting an OpenRouter key leaves the current account selected until the writer switches.
    await editor.locator('.swdr-el-dialogue').last().click();
    await page.getByRole('button', { name: 'AI partner' }).click();
    await dialog.getByText(/Your AI accounts/).click();
    await dialog.getByRole('textbox', { name: 'OpenRouter API key' }).fill('sk-or-user-key-0001');
    await dialog.getByRole('textbox', { name: 'OpenRouter API key' }).blur();
    const modelPicker = dialog.getByRole('combobox', { name: 'Model' });
    await expect(modelPicker).toHaveValue('custom:house-voice');
    await expect(dialog.getByRole('option', { name: 'house-voice · free' }).first()).toBeAttached();
    await expect(dialog.getByText('Your AI accounts (1 connected)')).toBeVisible();
    await modelPicker.selectOption('mine-openrouter:house-voice');
    await dialog.getByRole('button', { name: 'Review request' }).click();
    await expect(review.getByText('Your provider account')).toBeVisible();
    await expect(review.getByText('OpenRouter (your account) · house-voice')).toBeVisible();
    expect(providerRequests).toHaveLength(1);
    expect(await page.evaluate(() => localStorage.getItem('swdr-ai-keys'))).toContain('sk-or-user-key-0001');
    await review.getByRole('button', { name: 'Cancel' }).click();
    await choose(dialog, 'Specialist', /Dialogue Editor/);
    await choose(dialog, 'Source material', 'Current scene only');
    await choose(dialog, 'Response limit', '512 tokens');
    await dialog.getByRole('button', { name: 'Review request' }).click();
    await expect(review.getByText(/Dialogue Editor/)).toBeVisible();
    await review.getByRole('button', { name: 'Send to AI' }).click();
    await dialog.getByRole('checkbox', { name: /She pockets/ }).uncheck();
    await dialog.getByRole('button', { name: 'Insert into script' }).click();
    await expect(editor.getByText('The last boat never left.', { exact: true })).toHaveCount(2);
    await expect(editor.getByText('She pockets the ticket.', { exact: true })).toHaveCount(1);
    expect(providerRequests[1].max_tokens).toBe(512);
    expect(providerRequests[1].messages[0].content).toContain('Dialogue Editor');

    await editor.locator('.swdr-el-dialogue').last().click();
    await page.getByRole('button', { name: 'AI partner' }).click();
    await dialog.getByRole('button', { name: 'Script coverage' }).click();
    await dialog.getByRole('textbox', { name: 'Direction for the AI partner' }).fill('Reader report');
    await dialog.getByRole('button', { name: 'Review request' }).click();
    await review.getByRole('button', { name: 'Send to AI' }).click();
    await expect(dialog.getByRole('button', { name: /\[S1\].*Line/ })).toBeVisible();
    await expect(dialog.getByText('No source in this request for [S999].')).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Follow-up' }).fill('Clarify the reversal.');
    await dialog.getByRole('button', { name: 'Review follow-up' }).click();
    await expect(review.getByRole('textbox', { name: 'Conversation history' })).toHaveValue(/A reversal/);
    await review.getByRole('button', { name: 'Cancel' }).click();
    await dialog.getByRole('button', { name: 'Reject suggestion' }).click();
    await expect(dialog.getByRole('region', { name: 'AI partner response' })).toHaveCount(0);
    await expect(editor).not.toContainText('A reversal');
    await choose(dialog, 'Source material', 'No project text');
    await dialog.getByRole('button', { name: 'Review request' }).click();
    await expect(review.getByText('No project material will be sent.')).toBeVisible();
    await expect(review.getByRole('textbox', { name: 'Conversation history' })).toHaveCount(0);
    await expect(review.getByRole('button', { name: 'Send to AI' })).toBeDisabled();
    await expect(review.getByText(/outside the workspace AI budget/)).toBeVisible();
    expect(providerRequests).toHaveLength(3);
    expect(faults).toEqual([]);
  } finally {
    await context.close();
  }
});
