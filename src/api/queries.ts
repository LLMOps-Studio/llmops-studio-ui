import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type {
  Agent,
  DatasetSample,
  DatasetSummary,
  FleetEntry,
  GateRun,
  ModelList,
  NodeDescription,
  ObservabilityReport,
  PromptEntry,
  Run,
  Stage,
  SuiteDetail,
  SystemStatus,
  Team,
  User,
  ValidationResult,
  Version,
  Workflow,
} from './types';

/** Query keys in one place, so mutations can invalidate the right data. */
export const keys = {
  teams: ['teams'] as const,
  agents: (team: string) => ['teams', team, 'agents'] as const,
  agent: (team: string, agent: string) => ['teams', team, 'agents', agent] as const,
  versions: (team: string, agent: string) => ['teams', team, 'agents', agent, 'versions'] as const,
  versionGates: (team: string, agent: string, number: number) =>
    ['teams', team, 'agents', agent, 'versions', number, 'gates'] as const,
  fleet: ['fleet'] as const,
  gates: ['gates'] as const,
  gate: (id: number) => ['gates', id] as const,
  run: (id: string) => ['runs', id] as const,
  suites: ['suites'] as const,
  suite: (name: string) => ['suites', name] as const,
  system: ['system', 'status'] as const,
  users: ['users'] as const,
  nodes: ['nodes'] as const,
  validation: (workflow: string) => ['workflows', 'validate', workflow] as const,
  apiKeys: ['me', 'api-keys'] as const,
  audit: (action: string) => ['audit', action] as const,
  models: ['models'] as const,
  datasets: ['datasets'] as const,
  datasetSample: (path: string) => ['datasets', 'sample', path] as const,
  prompts: ['prompts'] as const,
  observability: ['observability'] as const,
};

/** Refetch interval while any gate in the list still runs. */
const RUNNING_POLL_MS = 3000;

function whileRunning(gates: GateRun[] | GateRun | undefined): number | false {
  const list = gates === undefined ? [] : Array.isArray(gates) ? gates : [gates];
  return list.some((gate) => gate.verdict === null) ? RUNNING_POLL_MS : false;
}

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

export function useFleet() {
  return useQuery({
    queryKey: keys.fleet,
    queryFn: async (): Promise<FleetEntry[]> => (await api.GET('/api/v1/fleet')).data ?? [],
    refetchInterval: (query) => whileRunning(query.state.data?.flatMap((entry) => (entry.gate ? [entry.gate] : []))),
  });
}

export function useAgent(team: string, agent: string) {
  return useQuery({
    queryKey: keys.agent(team, agent),
    queryFn: async (): Promise<Agent> =>
      (await api.GET('/api/v1/teams/{team}/agents/{agent}', { params: { path: { team, agent } } })).data!,
  });
}

export function useVersions(team: string, agent: string) {
  return useQuery({
    queryKey: keys.versions(team, agent),
    queryFn: async (): Promise<Version[]> =>
      (await api.GET('/api/v1/teams/{team}/agents/{agent}/versions', { params: { path: { team, agent } } })).data ?? [],
  });
}

export function useVersionGates(team: string, agent: string, number: number | null) {
  return useQuery({
    queryKey: keys.versionGates(team, agent, number ?? 0),
    enabled: number !== null,
    queryFn: async (): Promise<GateRun[]> =>
      (
        await api.GET('/api/v1/teams/{team}/agents/{agent}/versions/{number}/gates', {
          params: { path: { team, agent, number: number ?? 0 } },
        })
      ).data ?? [],
    refetchInterval: (query) => whileRunning(query.state.data),
  });
}

export function useRecentGates(limit = 50) {
  return useQuery({
    queryKey: [...keys.gates, limit],
    queryFn: async (): Promise<GateRun[]> => (await api.GET('/api/v1/gates', { params: { query: { limit } } })).data ?? [],
    refetchInterval: (query) => whileRunning(query.state.data),
  });
}

export function useGate(id: number) {
  return useQuery({
    queryKey: keys.gate(id),
    queryFn: async (): Promise<GateRun> => (await api.GET('/api/v1/gates/{gate_id}', { params: { path: { gate_id: id } } })).data!,
    refetchInterval: (query) => whileRunning(query.state.data),
  });
}

export function useRun(id: string | null | undefined) {
  return useQuery({
    queryKey: keys.run(id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<Run> => (await api.GET('/api/v1/runs/{run_id}', { params: { path: { run_id: id ?? '' } } })).data!,
  });
}

export function useSuites() {
  return useQuery({
    queryKey: keys.suites,
    queryFn: async (): Promise<string[]> => (await api.GET('/api/v1/suites')).data ?? [],
  });
}

export function useSuite(name: string | null) {
  return useQuery({
    queryKey: keys.suite(name ?? ''),
    enabled: Boolean(name),
    queryFn: async (): Promise<SuiteDetail> =>
      (await api.GET('/api/v1/suites/{name}', { params: { path: { name: name ?? '' } } })).data!,
  });
}

export function useSystemStatus() {
  return useQuery({
    queryKey: keys.system,
    queryFn: async (): Promise<SystemStatus> => (await api.GET('/api/v1/system/status')).data!,
    refetchInterval: 15000,
  });
}

/** Models of the gateway, for the model pickers of the labs. */
export function useModels() {
  return useQuery({
    queryKey: keys.models,
    queryFn: async (): Promise<ModelList> => (await api.GET('/api/v1/models')).data!,
    staleTime: 60_000,
  });
}

export function useDatasets() {
  return useQuery({
    queryKey: keys.datasets,
    queryFn: async (): Promise<DatasetSummary[]> => (await api.GET('/api/v1/datasets')).data ?? [],
  });
}

export function useDatasetSample(path: string | null) {
  return useQuery({
    queryKey: keys.datasetSample(path ?? ''),
    enabled: Boolean(path),
    queryFn: async (): Promise<DatasetSample> =>
      (await api.GET('/api/v1/datasets/sample', { params: { query: { path: path ?? '', limit: 10 } } })).data!,
  });
}

export function usePrompts() {
  return useQuery({
    queryKey: keys.prompts,
    queryFn: async (): Promise<PromptEntry[]> => (await api.GET('/api/v1/prompts')).data ?? [],
  });
}

export function useObservability() {
  return useQuery({
    queryKey: keys.observability,
    queryFn: async (): Promise<ObservabilityReport> => (await api.GET('/api/v1/observability')).data!,
    refetchInterval: 10_000,
  });
}

export function useUsers(enabled: boolean) {
  return useQuery({
    queryKey: keys.users,
    enabled,
    queryFn: async (): Promise<User[]> => (await api.GET('/api/v1/users')).data ?? [],
  });
}

export interface StartGate {
  team: string;
  agent: string;
  number: number;
  suite: string;
  force?: boolean;
}

/** Starts a gate run; a result for the same inputs comes back at once. */
export function useStartGate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ team, agent, number, suite, force = false }: StartGate): Promise<GateRun> =>
      (
        await api.POST('/api/v1/teams/{team}/agents/{agent}/versions/{number}/gates', {
          params: { path: { team, agent, number } },
          body: { suite, force, baseline: 'production' },
        })
      ).data!,
    onSuccess: (gate, { team, agent, number }) => {
      queryClient.setQueryData(keys.gate(gate.id), gate);
      void queryClient.invalidateQueries({ queryKey: keys.versionGates(team, agent, number) });
      void queryClient.invalidateQueries({ queryKey: keys.gates });
      void queryClient.invalidateQueries({ queryKey: keys.fleet });
    },
  });
}

export interface ChangeStage {
  team: string;
  agent: string;
  number: number;
  stage: Stage;
  reason?: string;
}

export function useChangeStage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ team, agent, number, stage, reason = '' }: ChangeStage) =>
      (
        await api.POST('/api/v1/teams/{team}/agents/{agent}/versions/{number}/stage', {
          params: { path: { team, agent, number } },
          body: { stage, reason },
        })
      ).data,
    onSuccess: (_, { team, agent }) => {
      void queryClient.invalidateQueries({ queryKey: keys.agent(team, agent) });
      void queryClient.invalidateQueries({ queryKey: keys.agents(team) });
      void queryClient.invalidateQueries({ queryKey: keys.fleet });
    },
  });
}

export function useNodeSpecs() {
  return useQuery({
    queryKey: keys.nodes,
    queryFn: async (): Promise<NodeDescription[]> => (await api.GET('/api/v1/nodes')).data ?? [],
    staleTime: Infinity,
  });
}

/** Server-side check of a workflow; the key is the workflow as JSON. */
export function useValidation(workflow: Workflow, enabled: boolean) {
  const text = JSON.stringify(workflow);
  return useQuery({
    queryKey: keys.validation(text),
    enabled,
    queryFn: async (): Promise<ValidationResult> => (await api.POST('/api/v1/workflows/validate', { body: workflow })).data!,
    placeholderData: (previous) => previous,
  });
}

export function useStartRun() {
  return useMutation({
    mutationFn: async (workflow: Workflow) => (await api.POST('/api/v1/runs', { body: { workflow, params: {} } })).data!,
  });
}
