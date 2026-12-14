import { useEffect, useMemo, useState } from 'react';
import type { Project } from '../model';
import type { StoryState } from './series-model';
import type { StoryUnit } from './story-profile';
import { startStoryAnalysis } from './start-analysis';
import { analyseStory, needsBackgroundIndex } from './background-analysis';
import type { StoryAnalysis, StoryRequest } from './background-analysis';

export function useStoryAnalysis(project: Project, data: StoryState, units: StoryUnit[], enabled = true) {
  const request = useMemo(() => enabled ? { project, data, units } : undefined, [enabled, project, data, units]);
  const [result, setResult] = useState<{ request: StoryRequest; analysis: StoryAnalysis }>();
  const immediate = useMemo(() => request && !needsBackgroundIndex(request) ? analyseStory(request) : undefined, [request]);
  useEffect(() => {
    if (!request || immediate) {
      setResult(undefined);
      return;
    }
    return startStoryAnalysis(request, analysis => setResult({ request, analysis }));
  }, [request, immediate]);

  // Effects run after paint. Hide the previous result synchronously on the render
  // that changes the boundary, including when switching into Audience mode.
  return immediate ?? (result && result.request === request ? result.analysis : undefined);
}
