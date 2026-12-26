import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { CheckServiceCreated, CheckServiceRecord, GateRun, JudgeOpinion, JudgeSamples, OwnSuite, ServiceVerdict, Suite, SuiteTrialRow } from './types';

const OWN = ['own-suites'] as const;

/** The own gates of a project; "*": of every project that the user reads. */
export function useOwnSuites(project: string | null) {
  return useQuery({
    queryKey: [...OWN, project],
    enabled: project !== null,
    queryFn: async (): Promise<OwnSuite[]> => (await api.GET('/api/v1/projects/{project}/suites', { params: { path: { project: project! } } })).data ?? [],
  });
}

export function useOwnSuite(project: string, name: string) {
  return useQuery({
    queryKey: [...OWN, project, name],
    retry: false,
    queryFn: async (): Promise<OwnSuite> => (await api.GET('/api/v1/projects/{project}/suites/{name}', { params: { path: { project, name } } })).data!,
  });
}

/** What the draft says about the answers of the last gates. */
export function useSuiteTrial(project: string, name: string, changedAt: string | undefined) {
  return useQuery({
    queryKey: [...OWN, project, name, 'trial', changedAt],
    enabled: changedAt !== undefined,
    queryFn: async (): Promise<SuiteTrialRow[]> => (await api.GET('/api/v1/projects/{project}/suites/{name}/trial', { params: { path: { project, name } } })).data ?? [],
  });
}

function useSuiteChange<Input, Output>(send: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: OWN });
      void queryClient.invalidateQueries({ queryKey: ['suites'] });
      void queryClient.invalidateQueries({ queryKey: ['notes'] });
    },
  });
}

export function useSaveOwnSuite(project: string) {
  return useSuiteChange(
    async ({ name, base, suite }: { name: string; base: string; suite: Suite }) =>
      (await api.PUT('/api/v1/projects/{project}/suites/{name}', { params: { path: { project, name } }, body: { base, suite } })).data!,
  );
}

/** Propose, publish, or send back with a reason. */
export function useMoveOwnSuite(project: string, name: string) {
  return useSuiteChange(async (move: { to: 'propose' | 'publish' } | { to: 'return'; reason: string }): Promise<OwnSuite> => {
    const params = { path: { project, name } };
    if (move.to === 'return') return (await api.POST('/api/v1/projects/{project}/suites/{name}/return', { params, body: { reason: move.reason } })).data!;
    if (move.to === 'propose') return (await api.POST('/api/v1/projects/{project}/suites/{name}/propose', { params })).data!;
    return (await api.POST('/api/v1/projects/{project}/suites/{name}/publish', { params })).data!;
  });
}

export function useRemoveOwnSuite(project: string) {
  return useSuiteChange(async (name: string) => {
    await api.DELETE('/api/v1/projects/{project}/suites/{name}', { params: { path: { project, name } } });
  });
}

const services = (project: string) => ['check-services', project] as const;

export function useCheckServices(project: string) {
  return useQuery({
    queryKey: services(project),
    queryFn: async (): Promise<CheckServiceRecord[]> => (await api.GET('/api/v1/projects/{project}/check-services', { params: { path: { project } } })).data ?? [],
  });
}

export function useSaveCheckService(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, url }: { name: string; url: string }): Promise<CheckServiceCreated> =>
      (await api.PUT('/api/v1/projects/{project}/check-services/{name}', { params: { path: { project, name } }, body: { url } })).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: services(project) }),
  });
}

export function useRemoveCheckService(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string): Promise<CheckServiceRecord[]> => (await api.DELETE('/api/v1/projects/{project}/check-services/{name}', { params: { path: { project, name } } })).data!,
    onSuccess: (list) => queryClient.setQueryData(services(project), list),
  });
}

export function useTestCheckService(project: string) {
  return useMutation({
    mutationFn: async ({ name, question, answer }: { name: string; question: string; answer: string }): Promise<ServiceVerdict> =>
      (await api.POST('/api/v1/projects/{project}/check-services/{name}/test', { params: { path: { project, name } }, body: { question, answer, expected: null } })).data!,
  });
}

/** Answers of the last gate, for a person and the judge to rate. */
export function useJudgeSamples(project: string, agent: string) {
  return useQuery({
    queryKey: ['judge-samples', project, agent],
    queryFn: async (): Promise<JudgeSamples> => (await api.GET('/api/v1/agents/{agent}/judge/samples', { params: { path: { agent }, query: { project } } })).data!,
  });
}

export function useAskJudge(project: string, agent: string) {
  return useMutation({
    mutationFn: async (body: { model: string; question: string; item_id: string }): Promise<JudgeOpinion> =>
      (await api.POST('/api/v1/agents/{agent}/judge/ask', { params: { path: { agent }, query: { project } }, body })).data!,
  });
}

export function useContinueGate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number): Promise<GateRun> => (await api.POST('/api/v1/gates/{gate_id}/continue', { params: { path: { gate_id: id } } })).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['gates'] }),
  });
}
