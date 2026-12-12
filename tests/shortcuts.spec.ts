import { caretIn, element, expect, makeProject, manuscript, openHome, test } from './support/browser';

test('the manuscript applies the full number row and keeps text, selection and history', async ({ page, pageFaults }) => {
  await openHome(page);
  await makeProject(page, 'Falling Snow');
  const first = page.locator('.swdr-pm [data-block-id]').first();
  await first.click();
  await page.keyboard.press('Control+2');
  await page.keyboard.type('Mara and Jun');
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Shift+ArrowLeft');
  const selection = { start: 10, end: 12 };
  await expect.poll(() => caretIn(first)).toEqual(selection);
  const order = ['general', 'scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition', 'shot', 'castList', 'act'];
  for (const [index, kind] of order.entries()) {
    await page.keyboard.press('Control+' + index);
    await expect(first).toHaveAttribute('data-element', kind);
    await expect(first).toHaveText('Mara and Jun');
    await expect.poll(() => caretIn(first)).toEqual(selection);
  }
  await page.keyboard.press('Control+z');
  await expect(first).toHaveAttribute('data-element', 'castList');
  await page.keyboard.press('Control+Shift+z');
  await expect(first).toHaveAttribute('data-element', 'act');
  await page.keyboard.press('Control+Shift+8');
  await expect(first).toHaveAttribute('data-element', 'note');
  await page.keyboard.press('F2');
  await page.keyboard.press('8');
  await expect(first).toHaveAttribute('data-element', 'castList');
  await page.keyboard.press('Control+s');
  await page.reload();
  await expect(first).toHaveAttribute('data-element', 'castList');
  await expect(first).toHaveText('Mara and Jun');
  expect(pageFaults).toEqual([]);
});

test('remapped bindings stay consistent between the reference, editor and command palette', async ({ page, pageFaults }) => {
  await openHome(page);
  await makeProject(page, 'Second Draft');
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await page.getByRole('button', { name: 'Keyboard shortcuts', exact: true }).click();
  await help.getByRole('button', { name: 'Change shortcuts' }).click();
  const note = help.getByRole('row', { name: /^Note\b/ });
  await note.getByRole('button').click();
  await page.keyboard.press('Control+8');
  await expect(help.getByRole('status').filter({ hasText: 'Already assigned to Cast List' })).toBeVisible();
  await page.keyboard.press('Control+Shift+7');
  await expect(note.getByRole('button')).toHaveText('Ctrl+Shift+7');
  await page.keyboard.press('Escape');
  await page.reload();
  await element(page, 'scene').click();
  await page.keyboard.press('Control+Shift+7');
  await expect(element(page, 'note')).toBeVisible();
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await palette.getByRole('combobox').fill('Format as Note');
  await expect(palette.getByRole('option', { name: /Format as Note/ })).toContainText('7');
  await palette.getByRole('combobox').fill('Format as General');
  await palette.getByRole('option', { name: /Format as General/ }).click();
  await expect(element(page, 'general')).toBeVisible();
  await page.getByRole('button', { name: 'Keyboard shortcuts', exact: true }).click();
  await help.getByRole('button', { name: 'Change shortcuts' }).click();
  await help.getByRole('button', { name: 'Reset to defaults' }).click();
  await expect(note.getByRole('button')).toHaveText('Ctrl+Shift+8');
  expect(pageFaults).toEqual([]);
});

test('the editor ignores composition and supports print, export, replace and continuous typing', async ({ page, pageFaults }) => {
  await openHome(page);
  await makeProject(page, 'The Watch');
  await element(page, 'scene').click();
  const editor = manuscript(page);
  for (const key of ['3', 'k', 'Enter', 'Tab']) {
    await editor.dispatchEvent('keydown', { key, ctrlKey: key.length === 1, isComposing: true });
  }
  await expect(page.locator('.swdr-el')).toHaveCount(1);
  await expect(element(page, 'scene')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Control+2');
  await page.keyboard.type('Watch, watch, watcher.');
  await page.keyboard.press('Control+h');
  await expect(page.getByRole('textbox', { name: 'Replace with' })).toBeFocused();
  await page.getByRole('textbox', { name: 'Find', exact: true }).fill('watch');
  await expect(page.locator('.swdr-find')).toHaveCount(3);
  await page.getByRole('button', { name: 'Whole words' }).click();
  await expect(page.locator('.swdr-find')).toHaveCount(2);
  await page.getByRole('button', { name: 'Match case' }).click();
  await expect(page.locator('.swdr-find')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(editor).toBeFocused();
  await page.keyboard.press('Control+Shift+e');
  await expect(page.locator('details.export-actions')).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(editor).toBeFocused();
  await page.evaluate(() => { window.print = () => { document.body.dataset.printed = document.querySelector('.swdr-print-area')?.textContent ?? ''; }; });
  await page.keyboard.press('Control+p');
  await expect(page.locator('body')).toHaveAttribute('data-printed', /Watch, watch, watcher/);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  const zoom = page.getByRole('button', { name: '100%' });
  for (const name of ['Continuous view', 'Typewriter scrolling']) {
    await zoom.click();
    await page.getByRole('menuitem', { name }).click();
  }
  await expect(page.locator('.swdr-continuous.swdr-typewriter')).toBeVisible();
  await expect(page.locator('.swdr-page-break')).toHaveCount(0);
  await expect(editor).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.type('Dawn.');
  await expect(element(page, 'action').last()).toHaveText('Dawn.');
  await page.reload();
  await expect(page.locator('.swdr-continuous.swdr-typewriter')).toBeVisible();
  await zoom.click();
  await page.getByRole('menuitem', { name: 'Paginated view' }).click();
  await expect(page.locator('.swdr-page-end')).toHaveCount(1);
  expect(pageFaults).toEqual([]);
});
