import { analyseStory, type StoryRequest } from './background-analysis';

self.onmessage = ({ data }: MessageEvent<StoryRequest>) => self.postMessage(analyseStory(data));
