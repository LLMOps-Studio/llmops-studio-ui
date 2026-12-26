import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { Agent, AgentUpdate, DescriptionChange, Team, TeamUpdate } from './types';

/** An edited name or description can be on any page, so all lists load again. */
function useEdit<T, R>(send: (change: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: send, onSuccess: () => void queryClient.invalidateQueries() });
}

export function useUpdateAgent(agent: Agent) {
  const params = { path: { agent: agent.slug }, query: { project: agent.project } };
  return useEdit(async (body: AgentUpdate): Promise<Agent> => (await api.PATCH('/api/v1/agents/{agent}', { params, body })).data!);
}

export function useUpdateTeam(team: string) {
  return useEdit(async (body: TeamUpdate): Promise<Team> => (await api.PATCH('/api/v1/teams/{team}', { params: { path: { team } }, body })).data!);
}

export function useDescribe() {
  return useEdit(async (body: DescriptionChange) => (await api.PUT('/api/v1/descriptions', { body })).data!);
}

/** Platform admin: give or take the rights of an admin. */
export function useSetAdmin() {
  return useEdit(async ({ username, admin }: { username: string; admin: boolean }) => (await api.PATCH('/api/v1/users/{username}', { params: { path: { username } }, body: { is_admin: admin } })).data!);
}
