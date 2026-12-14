// Timing is opt-in, local to the current tab and contains no script content.
// The Playwright matrix enables it before the production bundle loads.
export function profile<T>(phase: string, run: () => T): T {
  if (typeof window === 'undefined' || !Object.hasOwn(window, '__swdrMeasureEditor')) return run();
  const start = performance.now();
  const value = run();
  performance.measure('swdr:' + phase, { start });
  return value;
}
