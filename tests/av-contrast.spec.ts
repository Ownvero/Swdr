import { expect, loadDemo, test } from './support/browser';

for (const colorScheme of ['dark', 'light'] as const) {
  test(`AV cue text is legible in ${colorScheme} appearance`, async ({ page, pageFaults }) => {
    await page.emulateMedia({ colorScheme });
    await loadDemo(page);
    await page.getByRole('button', { name: 'Open project Night Signal' }).click();
    await page.getByRole('button', { name: 'Open Sixty-second cut', exact: true }).click();
    const cue = page.getByRole('table', { name: 'Timed cues' }).getByRole('textbox').first();
    await expect(cue).toBeVisible();
    const contrast = await cue.evaluate(input => {
      const luminance = (color: string) => {
        const channels = color.match(/[\d.]+/g)!.slice(0, 3).map(value => Number(value) / 255)
          .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
      };
      let surface: Element = input;
      while (surface.parentElement && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)') {
        surface = surface.parentElement;
      }
      const foreground = luminance(getComputedStyle(input).color);
      const background = luminance(getComputedStyle(surface).backgroundColor);
      return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    expect(pageFaults).toEqual([]);
  });
}
