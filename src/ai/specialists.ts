/** Trusted directions shared between the request preview and the provider adapter. */
export const SPECIALISTS = [
  { id: 'script', label: 'Script Editor', focus: 'Find the scene turn. Look for playable action, specific cuts and the cost of each choice.' },
  { id: 'story', label: 'Story Analyst', focus: 'Trace cause and effect, structure, stakes, setups and payoffs across the available material.' },
  { id: 'character', label: 'Character Editor', focus: 'Check choices and goals against prior actions. Label possible motives as interpretations.' },
  { id: 'dialogue', label: 'Dialogue Editor', focus: 'Compare speech rhythms and word choice. Preserve the beats and the differences between voices.' },
  { id: 'continuity', label: 'Continuity Editor', focus: 'Check time, possessions and who knows what. Distinguish missing information from contradictions.' }
] as const;
export type Specialist = typeof SPECIALISTS[number]['id'];
export type AiMode = 'brainstorm' | 'outline' | 'characters' | 'plot' | 'continue' | 'dialogue' | 'notes' | 'coverage' | 'logline' | 'creator' | 'ask';
export type AiBudget = { dailyCents: number; reservedCents: number; perModel: Record<string, number> };

export function defaultSpecialist(mode: AiMode): Specialist {
  if (mode === 'dialogue') return 'dialogue';
  if (mode === 'characters') return 'character';
  if (['brainstorm', 'outline', 'plot', 'logline'].includes(mode)) return 'story';
  return 'script';
}
