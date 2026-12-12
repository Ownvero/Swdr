import { productionLinks } from './support/browser';
import { readFileSync } from 'node:fs';
import { expect, loadDemo, test } from './support/browser';

// Serves every response with the production headers from vercel.json, so a Content-Security-Policy that
// would block part of the app fails here instead of on the live site.
const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as { headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }> };
function productionHeaders(pathname: string): Record<string, string> {
  return Object.fromEntries(config.headers
    .filter(rule => new RegExp(`^${rule.source}$`).test(pathname))
    .flatMap(rule => rule.headers.map(header => [header.key.toLowerCase(), header.value])));
}

test('the app runs under the production security headers', async ({ page, context }) => {
  test.setTimeout(90_000);
  expect(productionHeaders('/')['content-security-policy']).toContain("script-src 'self'");
  await context.route('**/*', async route => {
    const response = await route.fetch();
    const headers = productionHeaders(new URL(route.request().url()).pathname);
    await route.fulfill({ response, headers: { ...response.headers(), ...headers } });
  });
  const blocked: string[] = [];
  page.on('console', message => { if (/Content Security Policy|Refused to/i.test(message.text())) blocked.push(message.text()); });
  page.on('pageerror', error => blocked.push(error.message));
  await loadDemo(page);
  await page.getByRole('button', { name: 'Resume screenplay' }).click();
  await expect(page.getByRole('region', { name: 'Manuscript editor' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Project sections' });
  await nav.getByRole('link', { name: 'Overview', exact: true }).click();
  await productionLinks(page);
  for (const name of ['Schedule', 'Budget', 'Files']) await nav.getByRole('link', { name, exact: true }).click();
  await page.getByRole('link', { name: 'Projects' }).first().click();
  await page.getByRole('button', { name: 'Open project Frame by Frame' }).click();
  await nav.getByRole('link', { name: /Creator studio/ }).click();
  await page.getByRole('button', { name: /How a 3-person crew/ }).click();
  await page.getByRole('button', { name: 'Play preview' }).click();
  await page.waitForTimeout(600);
  expect(blocked).toEqual([]);
});

test('the canonical product overview has crawlable HTML and keeps the application out of search', async ({ page }) => {
  for (const path of ['/', '/index.html', '/team', '/api/team', '/api/mcp', '/mcp/example', '/about.html', '/about/extra']) {
    expect(productionHeaders(path)['x-robots-tag'], path).toBe('noindex, nofollow');
  }
  expect(productionHeaders('/about')['x-robots-tag']).toBeUndefined();
  expect(productionHeaders('/about')['content-security-policy']).toBe(productionHeaders('/')['content-security-policy']);

  const response = await page.goto('/about');
  expect(response?.status()).toBe(200);
  expect(await response?.text()).toContain('A writing workspace for screen and stage');
  expect(await response?.text()).not.toContain('<script');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://swdr.vercel.app/about');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A writing workspace for screen and stage');
  await expect(page.getByRole('link', { name: 'Open workspace', exact: true })).toHaveAttribute('href', '/');
});
