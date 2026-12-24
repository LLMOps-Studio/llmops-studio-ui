import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { keys } from './queries';
import type { Team } from './types';

/** Platform admin: close or open an account. A closed one cannot sign in. */
export function useSetUserActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ username, active }: { username: string; active: boolean }) =>
      (await api.PATCH('/api/v1/users/{username}', { params: { path: { username } }, body: { is_active: active } })).data,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.users }),
  });
}

/** Platform admin: a new password for a user who cannot sign in. */
export function useResetPassword() {
  return useMutation({
    mutationFn: async ({ username, password }: { username: string; password: string }) => {
      await api.PUT('/api/v1/users/{username}/password', { params: { path: { username } }, body: { password } });
    },
  });
}

export function useChangeMyPassword() {
  return useMutation({
    mutationFn: async (body: { current: string; password: string }) => {
      await api.PUT('/api/v1/me/password', { body });
    },
  });
}

/** Team lead: does a roll back need a gate first? */
export function useSetRollbackGate(team: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (needsGate: boolean): Promise<Team> =>
      (await api.PATCH('/api/v1/teams/{team}', { params: { path: { team } }, body: { rollback_needs_gate: needsGate } })).data!,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.teams });
      void queryClient.invalidateQueries({ queryKey: keys.agents });
    },
  });
}
