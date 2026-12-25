import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { ME_KEY } from '../auth/session';
import { keys } from './queries';
import type { Me, PasswordLinkRecord, Team } from './types';

/** Platform admin: close or open an account. A closed one cannot sign in. */
export function useSetUserActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ username, active }: { username: string; active: boolean }) =>
      (await api.PATCH('/api/v1/users/{username}', { params: { path: { username } }, body: { is_active: active } })).data,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.users }),
  });
}

/** Platform admin: a link with which the user sets the own password. */
export function useMakePasswordLink() {
  return useMutation({
    mutationFn: async (username: string) => (await api.POST('/api/v1/users/{username}/password-link', { params: { path: { username } } })).data!,
  });
}

/** Platform admin: end every session of a user. The password stays. */
export function useSignUserOut() {
  return useMutation({
    mutationFn: async (username: string) => {
      await api.POST('/api/v1/users/{username}/sign-out', { params: { path: { username } } });
    },
  });
}

const LINKS_KEY = ['me', 'password-links'];

/** The password links that an admin made for the signed-in user. */
export function useMyPasswordLinks() {
  return useQuery({
    queryKey: LINKS_KEY,
    queryFn: async (): Promise<PasswordLinkRecord[]> => (await api.GET('/api/v1/me/password-links')).data ?? [],
    refetchInterval: 5 * 60_000,
  });
}

/** `cancel`: the open link stops. `seen`: the user read the notice of a change. */
export function useAnswerPasswordLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (answer: 'cancel' | 'seen') => {
      if (answer === 'cancel') await api.POST('/api/v1/me/password-links/cancel');
      else await api.POST('/api/v1/me/password-links/seen');
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: LINKS_KEY }),
  });
}

export function useChangeMyName() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string): Promise<Me> => (await api.PATCH('/api/v1/me', { body: { display_name: name } })).data!,
    onSuccess: (me) => {
      queryClient.setQueryData(ME_KEY, me);
      void queryClient.invalidateQueries({ queryKey: keys.users });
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
