import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { arch, cpus, loadavg, platform, release, totalmem } from 'node:os';
import { join } from 'node:path';
import { exportArchive } from '../src/interchange/archive';
import { newBlock, newId, sourceFor } from '../src/model';
import { withStory } from '../src/story/series-model';
import { createProject } from '../src/workspace/project';
import { paginateDocument } from '../src/writing/layout';
import { element, expect, openHome, test } from './support/browser';

const out = process.env.SWDR_PROFILE_DIR;

// Kept outside the standard regression run. A performance result needs an
// otherwise idle machine and a served release build, with tracing disabled.
function fixture(pages: number, series: boolean) {
  const project = createProject('Night Signal', series ? 'series' : 'film', '', { seasons: 2, episodesPerSeason: 12 });
  const doc = project.documents.at(-1)!;
  const blocks = Array.from({ length: Math.ceil(pages * 1.25) }, (_, index) => [
    newBlock('scene', `INT. SIGNAL STATION ${index + 1} - NIGHT`),
    ...Array.from({ length: 16 }, () => newBlock('action', 'Through the window, a thin strip of moonlight moves across the empty track.'))
  ]).flat();
  let low = 1;
  let high = blocks.length;
  while (low < high) {
    const end = Math.floor((low + high) / 2);
    if (paginateDocument({ ...doc, blocks: blocks.slice(0, end) }).pages.length < pages) low = end + 1;
    else high = end;
  }
  doc.blocks = blocks.slice(0, low);
  expect(paginateDocument(doc).pages).toHaveLength(pages);
  if (!series) return project;

  const people = Array.from({ length: 36 }, (_, i) => ({ name: 'Speaker ' + i, id: newId() }));
  for (const episode of project.documents.slice(0, -1)) {
    episode.blocks = [newBlock('scene', 'INT. MEETING ROOM - DAY'), ...people.flatMap(person => [
      newBlock('character', person.name.toUpperCase()), newBlock('dialogue', 'Present.')
    ])];
  }
  const first = project.documents[0];
  const characters = people.map((person, i) => ({
    ...person, source: sourceFor(project, first, { sceneId: first.blocks[0].sceneId, blockId: first.blocks[1 + i * 2].id }),
    role: '', motivation: '', conflict: '', aliases: []
  }));
  return withStory(project, { schema: 1, canon: [], draft: { characters, points: [], exceptions: [] } });
}

interface InputSample { start: number; input: number; first: number; second: number }
declare global {
  interface Window {
    __swdrMeasureEditor: boolean;
    swdrSamples: InputSample[];
    swdrAnalysis: { start: number; finish?: number }[];
  }
}

function round(n: number) { return Number(n.toFixed(2)); }
function summary(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = (q: number) => round(sorted[Math.ceil(sorted.length * q) - 1]);
  return { p50: rank(.5), p95: rank(.95), p99: rank(.99), samples: samples.map(round) };
}

async function cgroup(name: string) {
  return readFile('/sys/fs/cgroup/' + name, 'utf8').then(value => value.trim(), () => null);
}

if (out) for (const kind of ['30', '120', '175', '285', 'series24']) {
  test('profile trusted typing · ' + kind, async ({ page, pageFaults }, info) => {
    const series = kind === 'series24';
    const pages = series ? 30 : Number(kind);
    const project = fixture(pages, series);
    const script = project.documents.at(-1)!;
    await page.addInitScript(() => {
      window.__swdrMeasureEditor = true;
      window.swdrSamples = [];
      window.swdrAnalysis = [];
      // Observe real completions, without intercepting the contents of a write.
      const transaction = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (...args) {
        const start = performance.now();
        const tx = transaction.apply(this, args);
        if (tx.mode === 'readwrite' && tx.objectStoreNames.contains('projects')) {
          tx.addEventListener('complete', () => performance.measure('swdr:projectWrite', { start }));
        }
        return tx;
      };
      const post = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (message, options?: StructuredSerializeOptions | Transferable[]) {
        if (message?.data?.characters && message.project && message.units) {
          const span: { start: number; finish?: number } = { start: performance.now() };
          window.swdrAnalysis.push(span);
          this.addEventListener('message', () => { span.finish = performance.now(); }, { once: true });
        }
        return Reflect.apply(post, this, [message, options]);
      };
      let start: number | undefined;
      document.addEventListener('keydown', event => { if (event.isTrusted) start = event.timeStamp; }, true);
      document.addEventListener('input', event => {
        if (start === undefined || !event.isTrusted || !(event.target instanceof Element) || !event.target.closest('.swdr-pm')) return;
        const sample = { start, input: performance.now() - start, first: 0, second: 0 };
        start = undefined;
        window.swdrSamples.push(sample);
        requestAnimationFrame(() => {
          sample.first = performance.now() - sample.start;
          requestAnimationFrame(() => { sample.second = performance.now() - sample.start; });
        });
      }, true);
    });
    await openHome(page);
    await page.getByRole('button', { name: 'Import script', exact: true }).click();
    await page.getByLabel('Choose script files').setInputFiles({
      name: 'Signal.swdr', mimeType: 'application/zip', buffer: Buffer.from(exportArchive(project))
    });
    await page.getByRole('button', { name: 'Restore project', exact: true }).click();
    await expect(page.getByRole('heading', { name: project.title, exact: true })).toBeVisible();
    await page.goto('/#p/' + project.id + '/write/' + script.id);
    await expect(page.getByText('Page 1 of ' + pages, { exact: true })).toBeVisible();
    if (series) {
      await page.getByRole('toolbar', { name: 'Writing tools' }).getByRole('button', { name: 'Series Intelligence', exact: true }).click();
      await page.waitForFunction(() => window.swdrAnalysis.some(job => job.finish));
    }

    const typeInto = async (paragraph: number, count: number, delay: number) => {
      const line = element(page, 'action').nth(paragraph);
      await line.click();
      await line.evaluate(node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        range.collapse(false);
        getSelection()!.removeAllRanges();
        getSelection()!.addRange(range);
      });
      await page.waitForTimeout(80);
      await page.evaluate(() => { window.swdrSamples = []; });
      const original = await line.textContent();
      for (let i = 0; i < count; i++) {
        await page.keyboard.press('x');
        // Trigger real local commits and the drawer's worker while input continues.
        if (series && i % 32 === 15) await page.keyboard.press('Control+s');
        if (delay) await page.waitForTimeout(delay);
      }
      await page.waitForFunction(n => window.swdrSamples.length >= n && window.swdrSamples.every(s => s.second > 0), count);
      const text = original + 'x'.repeat(count);
      expect(await line.textContent()).toBe(text);
      await expect(page.getByText('Saved on this device', { exact: true }).first()).toBeVisible();
      const samples = await page.evaluate(() => window.swdrSamples);
      expect(samples).toHaveLength(count);
      return { paragraph, text, samples };
    };
    await typeInto(0, 16, 0);
    const actions = await element(page, 'action').count();
    const sustained = await typeInto(Math.floor(actions / 2), 128, 32);
    const rapid = await typeInto(actions - 2, 96, 0);
    const { jobs, measures } = await page.evaluate(() => ({
      jobs: window.swdrAnalysis,
      measures: performance.getEntriesByType('measure').filter(m => m.name.startsWith('swdr:')).map(m => [m.name.slice(5), m.duration] as const)
    }));
    const phases = Object.fromEntries([...new Set(measures.map(([phase]) => phase))].map(phase =>
      [phase, summary(measures.filter(([name]) => name === phase).map(([, ms]) => ms))]));
    const describe = ({ samples }: typeof sustained) => {
      const first = summary(samples.map(s => s.first));
      return {
        samples: samples.length, targetMet: first.p95 < 16.7, keydownToFirstFrame: first,
        keydownToSecondFrame: summary(samples.map(s => s.second)), keydownToInput: summary(samples.map(s => s.input)),
        overlapWithCompletedAnalysisJobs: samples.filter(s => jobs.some(j => j.finish && s.start >= j.start && s.start <= j.finish)).length
      };
    };
    const evidence = {
      source: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      fixture: { pages, episodes: project.episodes.length, blocks: script.blocks.length, cast: series ? 36 : 0 },
      target: 'First animation callback p95 < 16.7 ms', units: 'ms', quantile: 'nearest rank',
      method: '16 warmups, 128 mid-script keys at 32 ms spacing after each press, 96 near-end keys without delay. Trusted keydown through input and two RAF callbacks. The series drawer is open with a save every 32 keys.',
      machine: {
        platform: platform(), release: release(), arch: arch(), cpu: cpus()[0].model, logicalCpus: cpus().length,
        hostRam: totalmem(), cpuQuota: await cgroup('cpu.max'), ramLimit: await cgroup('memory.max'),
        load: loadavg().map(round), node: process.version, browser: info.project.name, version: page.context().browser()?.version(), viewport: page.viewportSize()
      },
      sustained: describe(sustained), rapid: describe(rapid), phases,
      storyWorkerMs: jobs.flatMap(job => job.finish ? [round(job.finish - job.start)] : [])
    };
    await mkdir(out, { recursive: true });
    await writeFile(join(out, `${info.project.name}-${kind}-attempt-${info.retry + 1}.json`), JSON.stringify(evidence, null, 2) + '\n');
    console.log(kind, 'first-frame p95 ms', evidence.sustained.keydownToFirstFrame.p95, evidence.rapid.keydownToFirstFrame.p95);
    // Reload from the local store and verify both passages survived.
    await page.reload();
    for (const item of [sustained, rapid]) await expect(element(page, 'action').nth(item.paragraph)).toHaveText(item.text);
    expect(phases.projectWrite.samples.length).toBeGreaterThan(0);
    if (series) expect(evidence.sustained.overlapWithCompletedAnalysisJobs + evidence.rapid.overlapWithCompletedAnalysisJobs).toBeGreaterThan(0);
    expect(pageFaults).toEqual([]);
  });
}
