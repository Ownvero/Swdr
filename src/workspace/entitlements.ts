/** Shared policy. Only authenticated server records confer hosted permissions. */
export type Plan = 'free' | 'pro';

export const HOSTED_LIMITS = {
  free: { teamProjects: 1, aiPerDay: 10, connector: false },
  pro: { teamProjects: Infinity, aiPerDay: 150, connector: true }
} as const satisfies Record<Plan, { teamProjects: number; aiPerDay: number; connector: boolean }>;
