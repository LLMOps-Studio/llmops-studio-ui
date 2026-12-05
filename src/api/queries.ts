import { useQueries, useQuery } from '@tanstack/react-query';
import { api } from './client';
import type { Agent, Team } from './types';

/** Query keys in one place, so mutations can invalidate the right data. */
export const keys = {
  teams: ['teams'] as const,
  agents: (team: string) => ['teams', team, 'agents'] as const,
  agent: (team: string, agent: string) => ['teams', team, 'agents', agent] as const,
  versions: (team: string, agent: string) => ['teams', team, 'agents', agent, 'versions'] as const,
  apiKeys: ['me', 'api-keys'] as const,
  audit: (action: string) => ['audit', action] as const,
};

export function useTeams() {
  return useQuery({
    queryKey: keys.teams,
    queryFn: async (): Promise<Team[]> => (await api.GET('/api/v1/teams')).data ?? [],
  });
}

/** The agents of every team the user can see. */
export function useAllAgents(teams: Team[]) {
  return useQueries({
    queries: teams.map((team) => ({
      queryKey: keys.agents(team.slug),
      queryFn: async (): Promise<Agent[]> =>
        (await api.GET('/api/v1/teams/{team}/agents', { params: { path: { team: team.slug } } })).data ?? [],
    })),
    combine: (results) => ({
      agents: results.flatMap((result) => result.data ?? []),
      isPending: results.some((result) => result.isPending),
      error: results.find((result) => result.error)?.error ?? null,
    }),
  });
}
