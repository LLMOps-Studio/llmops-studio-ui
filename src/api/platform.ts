import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { keys } from './queries';
import type {
  LabPowerChange,
  LabPowerReport,
  OllamaReport,
  OperationChange,
  OperationSettings,
  OutboundHost,
  ProjectChannel,
  ProjectChannelSave,
  ProviderReport,
  TeamChannel,
  TeamChannelSave,
  TrialAnswer,
  TrialQuestion,
} from './types';

const PROVIDERS = ['admin', 'providers'] as const;
const OLLAMA = ['admin', 'ollama'] as const;
const OPERATION = ['admin', 'operation'] as const;
const LABS = ['admin', 'labs'] as const;
const OUTBOUND = ['admin', 'outbound'] as const;

/** A change of the gateway: its answer is the new report, and the model lists read again. */
function useProviderChange<Input>(send: (input: Input) => Promise<ProviderReport>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (report) => {
      queryClient.setQueryData(PROVIDERS, report);
      void queryClient.invalidateQueries({ queryKey: ['models'] });
      void queryClient.invalidateQueries({ queryKey: ['system'] });
      void queryClient.invalidateQueries({ queryKey: OUTBOUND });
    },
  });
}

export function useSetEgressMode() {
  return useProviderChange(async (mode: 'local-only' | 'allowlist') => (await api.PUT('/api/v1/admin/egress', { body: { mode, reason: '' } })).data!);
}

export function useSetProviderKey() {
  return useProviderChange(async ({ name, key }: { name: string; key: string }) => (await api.PUT('/api/v1/admin/providers/{name}/key', { params: { path: { name } }, body: { key } })).data!);
}

export function useRemoveProviderKey() {
  return useProviderChange(async (name: string) => (await api.DELETE('/api/v1/admin/providers/{name}/key', { params: { path: { name } } })).data!);
}

export function useAddProvider() {
  return useProviderChange(async ({ name, url }: { name: string; url: string }) => (await api.PUT('/api/v1/admin/providers/{name}', { params: { path: { name } }, body: { base_url: url } })).data!);
}

export function useRemoveProvider() {
  return useProviderChange(async (name: string) => (await api.DELETE('/api/v1/admin/providers/{name}', { params: { path: { name } } })).data!);
}

/** The models that a provider offers; asked only when a form needs them. */
export function useUpstreamModels(provider: string) {
  return useQuery({
    queryKey: ['admin', 'upstream', provider],
    enabled: provider !== '',
    retry: false,
    queryFn: async (): Promise<string[]> => (await api.GET('/api/v1/admin/providers/{name}/models', { params: { path: { name: provider } } })).data!.models,
  });
}

export function useAddModel() {
  return useProviderChange(async (body: { name: string; provider: string; model: string }) => (await api.POST('/api/v1/admin/models', { body })).data!);
}

export function useRemoveModel() {
  return useProviderChange(async (name: string) => (await api.DELETE('/api/v1/admin/models/{name}', { params: { path: { name } } })).data!);
}

export function useOllama(enabled = true) {
  return useQuery({ queryKey: OLLAMA, enabled, retry: false, queryFn: async (): Promise<OllamaReport> => (await api.GET('/api/v1/admin/ollama')).data! });
}

/** null: the built-in one again. */
export function useSetOllama() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (url: string | null): Promise<OllamaReport> => (await api.PUT('/api/v1/admin/ollama', { body: { url } })).data!,
    onSuccess: (report) => {
      queryClient.setQueryData(OLLAMA, report);
      void queryClient.invalidateQueries({ queryKey: ['models'] });
      void queryClient.invalidateQueries({ queryKey: PROVIDERS });
    },
  });
}

export function useOutbound(enabled = true) {
  return useQuery({ queryKey: OUTBOUND, enabled, queryFn: async (): Promise<OutboundHost[]> => (await api.GET('/api/v1/admin/outbound')).data ?? [] });
}

export function useDecideHost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ host, state }: { host: string; state: 'allowed' | 'refused' }): Promise<OutboundHost[]> =>
      (await api.PUT('/api/v1/admin/outbound/{host}', { params: { path: { host } }, body: { state, reason: '' } })).data!,
    onSuccess: (hosts) => queryClient.setQueryData(OUTBOUND, hosts),
  });
}

export function useOperation(enabled = true) {
  return useQuery({ queryKey: OPERATION, enabled, queryFn: async (): Promise<OperationSettings> => (await api.GET('/api/v1/admin/operation')).data! });
}

/** Saves the fields that changed; the others keep their value. */
export function useSaveOperation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: Partial<OperationChange>): Promise<OperationSettings> => {
      const now = (await api.GET('/api/v1/admin/operation')).data!;
      return (await api.PUT('/api/v1/admin/operation', { body: { ...now, reason: '', ...change } as OperationChange })).data!;
    },
    onSuccess: (settings) => {
      queryClient.setQueryData(OPERATION, settings);
      void queryClient.invalidateQueries({ queryKey: ['fleet'] });
      void queryClient.invalidateQueries({ queryKey: keys.system });
    },
  });
}

export function useLabPower(enabled = true) {
  return useQuery({ queryKey: LABS, enabled, refetchInterval: 10_000, queryFn: async (): Promise<LabPowerReport> => (await api.GET('/api/v1/admin/labs')).data! });
}

export function useSetLabPower() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: Partial<LabPowerChange>): Promise<LabPowerReport> => {
      const now = queryClient.getQueryData<LabPowerReport>(LABS) ?? (await api.GET('/api/v1/admin/labs')).data!;
      return (await api.PUT('/api/v1/admin/labs', { body: { modes: {}, sleep_after_min: now.sleep_after_min, reason: '', ...change } })).data!;
    },
    onSuccess: (report) => {
      queryClient.setQueryData(LABS, report);
      void queryClient.invalidateQueries({ queryKey: ['system'] });
    },
  });
}

export function useTeamChannel(team: string) {
  return useQuery({ queryKey: ['channels', 'team', team], queryFn: async (): Promise<TeamChannel> => (await api.GET('/api/v1/teams/{team}/messages', { params: { path: { team } } })).data! });
}

export function useSaveTeamChannel(team: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: TeamChannelSave): Promise<TeamChannel> => (await api.PUT('/api/v1/teams/{team}/messages', { params: { path: { team } }, body })).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['channels'] }),
  });
}

export function useTestTeamChannel(team: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<TeamChannel> => (await api.POST('/api/v1/teams/{team}/messages/test', { params: { path: { team } } })).data!,
    onSuccess: (channel) => queryClient.setQueryData(['channels', 'team', team], channel),
  });
}

export function projectChannelQuery(project: string) {
  return { queryKey: ['channels', 'project', project], queryFn: async (): Promise<ProjectChannel> => (await api.GET('/api/v1/projects/{project}/messages', { params: { path: { project } } })).data! };
}

export function useProjectChannel(project: string) {
  return useQuery(projectChannelQuery(project));
}

export function useSaveProjectChannel(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: ProjectChannelSave): Promise<ProjectChannel> => (await api.PUT('/api/v1/projects/{project}/messages', { params: { path: { project } }, body })).data!,
    onSuccess: (channel) => queryClient.setQueryData(['channels', 'project', project], channel),
  });
}

export function useTestProjectChannel(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<ProjectChannel> => (await api.POST('/api/v1/projects/{project}/messages/test', { params: { path: { project } } })).data!,
    onSuccess: (channel) => queryClient.setQueryData(['channels', 'project', project], channel),
  });
}

/** One question to one model; the page asks its models one after the other. */
export async function askModel(project: string, body: TrialQuestion): Promise<TrialAnswer> {
  return (await api.POST('/api/v1/projects/{slug}/try', { params: { path: { slug: project } }, body })).data!;
}
