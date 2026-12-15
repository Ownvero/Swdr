import { analyseStory, workerRequest, type StoryAnalysis, type StoryRequest } from './background-analysis';

type WorkerFactory = () => Worker;

/** Each worker owns exactly one projection. A new project, revision or scope cancels it. */
export function startStoryAnalysis(request: StoryRequest, ready: (result: StoryAnalysis) => void,
  createWorker: WorkerFactory = () => new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' })
) {
  let worker: Worker | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let active = true;
  function cancel() {
    if (!active) return;
    active = false;
    clearTimeout(timeout);
    worker?.terminate();
  }
  function fallback() {
    if (!active) return;
    cancel();
    ready(analyseStory(request));
  }
  try {
    worker = createWorker();
    worker.onmessage = ({ data }: MessageEvent<StoryAnalysis>) => {
      if (!active) return;
      cancel();
      // Restore only the exact characters supplied by the calling projection.
      // Structured clone keeps the list and the per-character map linked.
      const people = new Map(request.data.characters.map(person => [person.id, person]));
      for (const pair of data.network.list) {
        pair.a = people.get(pair.a.id)!;
        pair.b = people.get(pair.b.id)!;
      }
      ready(data);
    };
    worker.onmessageerror = fallback;
    worker.onerror = event => { event.preventDefault(); fallback(); };
    timeout = setTimeout(fallback, 30_000);
    worker.postMessage(workerRequest(request));
  } catch {
    // Unsupported Worker API, CSP denial or structured-clone error.
    fallback();
  }
  return cancel;
}
