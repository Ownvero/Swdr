/** Shared policy. Only authenticated server records confer hosted permissions. */
export type Plan = 'free' | 'pro';

export const HOSTED_LIMITS = {
  free: { teamProjects: 1, aiPerDay: 10, connector: false, specialists: false },
  pro: { teamProjects: Infinity, aiPerDay: 150, connector: true, specialists: true }
} as const satisfies Record<Plan, { teamProjects: number; aiPerDay: number; connector: boolean; specialists: boolean }>;

/** The local decision is separate from server grants. A demo or an existing installation
 * can never grant a server role, AI budget, payment receipt or connector access. */
export const FEATURES = {
  writing: ['free', 'Writing, pagination and title pages'],
  characters: ['free', 'Character profiles, portraits and script evidence'],
  outline: ['free', 'Outlines and beat boards'],
  safety: ['free', 'Autosave, recovery, native and encrypted backups'],
  interchange: ['free', 'PDF, Fountain and project exports'],
  intelligence: ['pro', 'Relationships, chronology and continuity'],
  casting: ['pro', 'Casting and performer history'],
  revisions: ['pro', 'Scene reordering, revision sets and page locks'],
  fdx: ['pro', 'Final Draft interchange'],
  production: ['pro', 'Breakdowns, schedules, budgets and call sheets'],
  editorial: ['pro', 'Documentary research and commercial briefs'],
  creator: ['pro', 'Creator studio and publishing packs'],
  specialists: ['pro', 'AI specialists and private connectors']
} as const;

export type Feature = keyof typeof FEATURES;
export type LocalAccess = 'free' | 'pro' | 'studio' | 'demo';
export function canUse(access: LocalAccess, feature: Feature) {
  return FEATURES[feature][0] === 'free' || access === 'pro' || ((access === 'studio' || access === 'demo') && feature !== 'specialists');
}
