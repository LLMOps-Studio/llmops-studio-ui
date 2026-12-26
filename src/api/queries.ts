import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { projectSelection } from '../projects/selection';
import { api } from './client';
import type {
  NightReport,
  NightSummary,
  PendingChange,
  ProjectName,
  ProjectQuota,
  QueuedRun,
  QuotaSettings,
  AcceptResult,
  AuditEntry,
  NoteChange,
  NoteCreate,
  NoteRecord,
  NoteTarget,
  ProjectMember,
  ProjectRole,
  ProviderAccess,
  Agent,
  AgentDatasets,
  CandidateRecord,
  CandidateStatus,
  ImportDetail,
  ImportMapped,
  ImportRecord,
  Project,
  ProjectCreate,
  ProjectUpdate,
  TraceFormat,
  AssetDetail,
  AssetKind,
  AssetRecord,
  AssetRows,
  AssetVersionCreated,
  GateSettings,
  GateSettingsView,
  PromptDetail,
  PromptDiff,
  PromptRecord,
  PromptVersionCreated,
  DatasetSample,
  DatasetSummary,
  AgentType,
  FleetEntry,
  GateComparison,
  GateRun,
  ModelList,
  NodeDescription,
  ObservabilityReport,
  PromptEntry,
  Run,
  RunComparison,
  RunSummary,
  SavedWorkflow,
  SavedWorkflowDetail,
  SavedWorkflowVersion,
  SavedWorkflowVersionCreated,
  Stage,
  SuiteDetail,
  SystemStatus,
  PriceList,
  ProviderReport,
  Team,
  User,
  ValidationResult,
  VersionSpecDraft,
  Version,
  Workflow,
} from './types';

/** Query keys in one place, so mutations can invalidate the right data. */
export const keys = {
  teams: ['teams'] as const,
  projects: ['projects'] as const,
  agents: ['agents'] as const,
  agent: (project: string, agent: string) => ['agents', project, agent] as const,
  versions: (project: string, agent: string) => ['agents', project, agent, 'versions'] as const,
  versionGates: (project: string, agent: string, number: number) =>
    ['agents', project, agent, 'versions', number, 'gates'] as const,
  agentDatasets: (project: string, agent: string) => ['agents', project, agent, 'datasets'] as const,
  imports: ['imports'] as const,
  traceImport: (id: number) => ['imports', id] as const,
  candidates: (id: number, status: string) => ['imports', id, 'candidates', status] as const,
  fleet: ['fleet'] as const,
  fleetPage: (filter: FleetQuery) => ['fleet', filter] as const,
  nights: ['revalidation', 'nights'] as const,
  night: (id: number) => ['revalidation', 'nights', id] as const,
  preview: ['revalidation', 'preview'] as const,
  runQueue: ['runs', 'queue'] as const,
  quota: (project: string) => ['projects', project, 'quota'] as const,
  providers: ['admin', 'providers'] as const,
  prices: ['admin', 'prices'] as const,
  gates: ['gates'] as const,
  gatePage: (filter: GateQuery) => ['gates', 'page', filter] as const,
  gate: (id: number) => ['gates', id] as const,
  run: (id: string) => ['runs', id] as const,
  runs: (workflowId: number | null, offset: number, limit: number) => ['runs', 'list', workflowId ?? 'all', offset, limit] as const,
  runComparison: (a: string, b: string) => ['runs', 'compare', a, b] as const,
  versionSpecDraft: (runId: string) => ['runs', runId, 'version-spec'] as const,
  gateComparison: (a: number, b: number) => ['gates', 'compare', a, b] as const,
  savedWorkflows: ['saved-workflows'] as const,
  savedWorkflow: (id: number) => ['saved-workflows', id] as const,
  savedWorkflowVersion: (id: number, number: number) => ['saved-workflows', id, 'versions', number] as const,
  suites: ['suites'] as const,
  suite: (name: string) => ['suites', name] as const,
  system: ['system', 'status'] as const,
  users: ['users'] as const,
  nodes: ['nodes'] as const,
  validation: (workflow: string) => ['workflows', 'validate', workflow] as const,
  apiKeys: ['me', 'api-keys'] as const,
  audit: (filter: Record<string, string>, before?: number) => ['audit', filter, before ?? null] as const,
  models: ['models'] as const,
  datasets: ['datasets'] as const,
  datasetSample: (path: string) => ['datasets', 'sample', path] as const,
  prompts: ['prompts'] as const,
  projectPrompts: (project: string) => ['prompts', 'project', project] as const,
  promptsInUse: ['prompts', 'in-use'] as const,
  prompt: (id: number) => ['prompts', id] as const,
  promptDiff: (id: number, base: number, head: number) => ['prompts', id, 'diff', base, head] as const,
  assets: (kind: AssetKind) => ['assets', kind] as const,
  projectAssets: (kind: AssetKind, project: string) => ['assets', kind, 'project', project] as const,
  asset: (id: number) => ['assets', 'detail', id] as const,
  projectMembers: (project: string) => ['projects', project, 'members'] as const,
  projectActivity: (project: string, user: string, kind: string) => ['projects', project, 'activity', user, kind] as const,
  notes: (project: string, kind: string, target: string) => ['notes', project, kind, target] as const,
  providerAccess: ['admin', 'provider-access'] as const,
  assetRows: (id: number, number: number) => ['assets', 'detail', id, 'rows', number] as const,
  gateSettings: (project: string, agent: string) => ['agents', project, agent, 'gate-settings'] as const,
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

/** The agents of the selected project (of every project for "All projects"). */
export function useAgents() {
  return useQuery({
    queryKey: keys.agents,
    queryFn: async (): Promise<Agent[]> => (await api.GET('/api/v1/agents')).data ?? [],
  });
}

/** Filters and one page of the fleet; the server counts all matches. */
export interface FleetQuery {
  /** Empty: the selected project (or every project for "All projects"). */
  project: string;
  agentType: AgentType | '';
  verdict: string;
  offset: number;
  limit: number;
}

export interface FleetPageData {
  entries: FleetEntry[];
  total: number;
}

export function useFleetPage(filter: FleetQuery) {
  return useQuery({
    queryKey: keys.fleetPage(filter),
    queryFn: async (): Promise<FleetPageData> => {
      const { data, response } = await api.GET('/api/v1/fleet', {
        params: {
          query: {
            project: filter.project || undefined,
            agent_type: filter.agentType || undefined,
            verdict: filter.verdict || undefined,
            offset: filter.offset,
            limit: filter.limit,
          },
        },
      });
      const entries = data ?? [];
      return { entries, total: Number(response.headers.get('X-Total-Count') ?? entries.length) };
    },
    refetchInterval: (query) => whileRunning(query.state.data?.entries.flatMap((entry) => (entry.gate ? [entry.gate] : []))),
  });
}

/** The nightly checks, newest first, counted over the projects the user reads. */
export function useNights() {
  return useQuery({
    queryKey: keys.nights,
    queryFn: async (): Promise<NightSummary[]> => (await api.GET('/api/v1/revalidation/nights')).data ?? [],
  });
}

export function useNight(id: number | null) {
  return useQuery({
    queryKey: keys.night(id ?? 0),
    enabled: id !== null,
    queryFn: async (): Promise<NightReport> =>
      (await api.GET('/api/v1/revalidation/nights/{night_id}', { params: { path: { night_id: id! } } })).data!,
  });
}

/** Platform admin: run the nightly check now. */
export function useStartNight() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<NightReport> => (await api.POST('/api/v1/revalidation/nights')).data!,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['revalidation'] });
      void queryClient.invalidateQueries({ queryKey: keys.gates });
    },
  });
}

/** Production versions whose gate inputs changed since their last gate. */
export function usePendingChanges() {
  return useQuery({
    queryKey: keys.preview,
    queryFn: async (): Promise<PendingChange[]> => (await api.GET('/api/v1/revalidation/preview')).data ?? [],
  });
}

const QUEUE_POLL_MS = 3000;

/** Queued runs with their place in the whole queue. */
export function useRunQueue() {
  return useQuery({
    queryKey: keys.runQueue,
    queryFn: async (): Promise<QueuedRun[]> => (await api.GET('/api/v1/runs/queue')).data ?? [],
    refetchInterval: (query) => ((query.state.data?.length ?? 0) > 0 ? QUEUE_POLL_MS : false),
  });
}

/** The daily limits of a project and its use today. */
/** `follow`: ask again now and then, as runs use tokens. */
export function useProjectQuota(project: string, follow = false) {
  return useQuery({
    queryKey: keys.quota(project),
    enabled: project !== '',
    refetchInterval: follow ? 15_000 : false,
    queryFn: async (): Promise<ProjectQuota> =>
      (await api.GET('/api/v1/projects/{slug}/quota', { params: { path: { slug: project } } })).data!,
  });
}

export function useSetProjectQuota(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: QuotaSettings): Promise<ProjectQuota> =>
      (await api.PUT('/api/v1/admin/projects/{slug}/quota', { params: { path: { slug: project } }, body })).data!,
    onSuccess: (quota) => queryClient.setQueryData(keys.quota(project), quota),
  });
}

export function useFleet() {
  return useQuery({
    queryKey: keys.fleet,
    queryFn: async (): Promise<FleetEntry[]> => (await api.GET('/api/v1/fleet')).data ?? [],
    refetchInterval: (query) => whileRunning(query.state.data?.flatMap((entry) => (entry.gate ? [entry.gate] : []))),
  });
}

export function useAgent(project: string, agent: string) {
  return useQuery({
    queryKey: keys.agent(project, agent),
    queryFn: async (): Promise<Agent> =>
      (await api.GET('/api/v1/agents/{agent}', { params: { path: { agent }, query: { project } } })).data!,
  });
}

export function useVersions(project: string, agent: string) {
  return useQuery({
    queryKey: keys.versions(project, agent),
    queryFn: async (): Promise<Version[]> =>
      (await api.GET('/api/v1/agents/{agent}/versions', { params: { path: { agent }, query: { project } } })).data ?? [],
  });
}

export function useVersionGates(project: string, agent: string, number: number | null) {
  return useQuery({
    queryKey: keys.versionGates(project, agent, number ?? 0),
    enabled: number !== null,
    queryFn: async (): Promise<GateRun[]> =>
      (
        await api.GET('/api/v1/agents/{agent}/versions/{number}/gates', {
          params: { path: { agent, number: number ?? 0 }, query: { project } },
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

/** Filters and one page of the gate runs; the server counts all matches. */
export interface GateQuery {
  trigger: GateRun['trigger'] | null;
  /** A verdict, "running", or "" for all. */
  verdict: string;
  agent: string;
  offset: number;
  limit: number;
}

export interface GatePageData {
  gates: GateRun[];
  total: number;
}

export function useGatePage(filter: GateQuery) {
  return useQuery({
    queryKey: keys.gatePage(filter),
    queryFn: async (): Promise<GatePageData> => {
      const { data, response } = await api.GET('/api/v1/gates', {
        params: {
          query: {
            trigger: filter.trigger ?? undefined,
            verdict: filter.verdict || undefined,
            agent: filter.agent || undefined,
            offset: filter.offset,
            limit: filter.limit,
          },
        },
      });
      const gates = data ?? [];
      return { gates, total: Number(response.headers.get('X-Total-Count') ?? gates.length) };
    },
    placeholderData: keepPreviousData,
    refetchInterval: (query) => whileRunning(query.state.data?.gates),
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
    // The count of answers moves while the run works.
    refetchInterval: (query) => (query.state.data?.status === 'running' ? 2_000 : false),
  });
}

export function useSuites(project?: string) {
  return useQuery({
    // With a project: its own gates too, after the built-in ones.
    queryKey: [...keys.suites, 'names', project ?? ''],
    queryFn: async (): Promise<string[]> => (await api.GET('/api/v1/suites', { params: { query: project ? { project } : {} } })).data ?? [],
  });
}

export function useSuite(name: string | null, project?: string) {
  return useQuery({
    queryKey: [...keys.suite(name ?? ''), project ?? ''],
    enabled: Boolean(name),
    queryFn: async (): Promise<SuiteDetail> =>
      (await api.GET('/api/v1/suites/{name}', { params: { path: { name: name ?? '' }, query: project ? { project } : {} } })).data!,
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
export function useModels(project?: string) {
  return useQuery({
    // The list depends on the project (its providers); the request adds it.
    queryKey: [...keys.models, project ?? projectSelection.concrete],
    queryFn: async (): Promise<ModelList> => (await api.GET('/api/v1/models', project ? { params: { query: { project } } } : {})).data!,
    staleTime: 60_000,
    // A gateway that did not answer gets asked again, so a model picker
    // that shows a text box comes back when the gateway does.
    refetchInterval: (query) => (query.state.data?.reachable === false ? 10_000 : false),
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

/** The prompts in the specs of agent versions. */
export function usePromptsInUse() {
  return useQuery({
    queryKey: keys.promptsInUse,
    queryFn: async (): Promise<PromptEntry[]> => (await api.GET('/api/v1/prompts/in-use')).data ?? [],
  });
}

/** The prompt store: saved prompts with their newest version. */
/** The prompts of the selected project, or of `project` (e.g. the project of an agent). */
export function usePrompts(project?: string) {
  return useQuery({
    queryKey: project ? keys.projectPrompts(project) : keys.prompts,
    queryFn: async (): Promise<PromptRecord[]> => (await api.GET('/api/v1/prompts', project ? { params: { query: { project } } } : {})).data ?? [],
  });
}

export function usePrompt(id: number | null) {
  return useQuery({
    queryKey: keys.prompt(id ?? 0),
    enabled: id !== null,
    queryFn: async (): Promise<PromptDetail> =>
      (
        await api.GET('/api/v1/prompts/{prompt_id}', {
          params: { path: { prompt_id: id ?? 0 } },
        })
      ).data!,
  });
}

/** Line diff of two versions of a saved prompt. */
export function usePromptDiff(id: number, base: number, head: number) {
  return useQuery({
    queryKey: keys.promptDiff(id, base, head),
    enabled: base !== head,
    queryFn: async (): Promise<PromptDiff> =>
      (
        await api.GET('/api/v1/prompts/{prompt_id}/diff', {
          params: { path: { prompt_id: id }, query: { base, head } },
        })
      ).data!,
  });
}

export interface PromptText {
  system: string;
  template: string;
  note?: string;
}

/** Saves a prompt text: a new prompt, or a new version of the one with that name. */
export function useSavePrompt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, text }: { name: string; text: PromptText }): Promise<PromptVersionCreated> => {
      const saved = (await api.GET('/api/v1/prompts')).data ?? [];
      const existing = saved.find((prompt) => prompt.name === name);
      if (existing) {
        return (
          await api.POST('/api/v1/prompts/{prompt_id}/versions', {
            params: { path: { prompt_id: existing.id } },
            body: { note: '', ...text },
          })
        ).data!;
      }
      const created = (
        await api.POST('/api/v1/prompts', {
          body: { name, description: '', note: '', ...text },
        })
      ).data!;
      return { ...created.latest, created: true };
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.prompts }),
  });
}

/** The assets of the selected project, or of `project` (e.g. the project of an agent). */
export function useAssets(kind: AssetKind, project?: string) {
  return useQuery({
    queryKey: project ? keys.projectAssets(kind, project) : keys.assets(kind),
    queryFn: async (): Promise<AssetRecord[]> => (await api.GET('/api/v1/assets', { params: { query: project ? { kind, project } : { kind } } })).data ?? [],
  });
}

export function useAsset(id: number | null) {
  return useQuery({
    queryKey: keys.asset(id ?? 0),
    enabled: id !== null,
    queryFn: async (): Promise<AssetDetail> =>
      (
        await api.GET('/api/v1/assets/{asset_id}', {
          params: { path: { asset_id: id ?? 0 } },
        })
      ).data!,
  });
}

export function useAssetRows(id: number | null, number: number | null) {
  return useQuery({
    queryKey: keys.assetRows(id ?? 0, number ?? 0),
    enabled: id !== null && number !== null,
    queryFn: async (): Promise<AssetRows> =>
      (
        await api.GET('/api/v1/assets/{asset_id}/versions/{number}/rows', {
          params: {
            path: { asset_id: id ?? 0, number: number ?? 0 },
            query: { limit: 1000 },
          },
        })
      ).data!,
  });
}

export interface AssetUpload {
  kind: AssetKind;
  name: string;
  file: File;
  description?: string;
  suite?: string;
}

/** Uploads a dataset or corpus as version 1 (multipart form). */
export function useCreateAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ kind, name, file, description = '', suite }: AssetUpload): Promise<AssetDetail> => {
      const form = new FormData();
      form.set('kind', kind);
      form.set('name', name);
      form.set('description', description);
      if (suite) form.set('suite', suite);
      form.set('file', file);
      return (
        await api.POST('/api/v1/assets', {
          // The form replaces the typed body; the server validates it.
          body: {} as never,
          bodySerializer: () => form,
        })
      ).data!;
    },
    onSuccess: (asset) => void queryClient.invalidateQueries({ queryKey: keys.assets(asset.kind) }),
  });
}

/** A new version of an asset from a file. */
export function useAddAssetFile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, file, note = '' }: { id: number; file: File; note?: string }): Promise<AssetVersionCreated> => {
      const form = new FormData();
      form.set('note', note);
      form.set('file', file);
      return (
        await api.POST('/api/v1/assets/{asset_id}/versions', {
          params: { path: { asset_id: id } },
          body: {} as never,
          bodySerializer: () => form,
        })
      ).data!;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['assets'] }),
  });
}

/** A new dataset version from edited rows. */
export function useAddAssetRows() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, rows, note }: { id: number; rows: Record<string, unknown>[]; note: string }): Promise<AssetVersionCreated> =>
      (
        await api.POST('/api/v1/assets/{asset_id}/rows', {
          params: { path: { asset_id: id } },
          body: { rows, note },
        })
      ).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['assets'] }),
  });
}

/** The stored file of one asset version, e.g. a corpus for the RAG lab. */
export async function fetchAssetFile(id: number, number: number, name: string): Promise<File> {
  const { data } = await api.GET('/api/v1/assets/{asset_id}/versions/{number}/file', {
    params: { path: { asset_id: id, number } },
    parseAs: 'blob',
  });
  return new File([data as Blob], name, { type: (data as Blob).type });
}

/** A new dataset version: the latest rows, then ``rows``. */
export function useAppendAssetRows() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, rows, note }: { id: number; rows: Record<string, unknown>[]; note: string }): Promise<AssetVersionCreated> =>
      (
        await api.POST('/api/v1/assets/{asset_id}/rows:append', {
          params: { path: { asset_id: id } },
          body: { rows, note },
        })
      ).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['assets'] }),
  });
}

export function useGateSettings(project: string, agent: string) {
  return useQuery({
    queryKey: keys.gateSettings(project, agent),
    retry: false,
    queryFn: async (): Promise<GateSettingsView> =>
      (
        await api.GET('/api/v1/agents/{agent}/gate-settings', {
          params: { path: { agent }, query: { project } },
        })
      ).data!,
  });
}

export function useSaveGateSettings(project: string, agent: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settings: GateSettings): Promise<GateSettingsView> =>
      (
        await api.PUT('/api/v1/agents/{agent}/gate-settings', {
          params: { path: { agent }, query: { project } },
          body: settings,
        })
      ).data!,
    onSuccess: (view) => {
      queryClient.setQueryData(keys.gateSettings(project, agent), view);
      void queryClient.invalidateQueries({ queryKey: ['assets'] });
    },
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
  project: string;
  agent: string;
  number: number;
  suite: string;
  force?: boolean;
  /** "production" (default), a version number, or null for no baseline. */
  baseline?: string | number | null;
}

/** Starts a gate run; a result for the same inputs comes back at once. */
export function useStartGate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ project, agent, number, suite, force = false, baseline = 'production' }: StartGate): Promise<GateRun> =>
      (
        await api.POST('/api/v1/agents/{agent}/versions/{number}/gates', {
          params: { path: { agent, number }, query: { project } },
          body: { suite, force, baseline },
        })
      ).data!,
    onSuccess: (gate, { project, agent, number }) => {
      queryClient.setQueryData(keys.gate(gate.id), gate);
      void queryClient.invalidateQueries({ queryKey: keys.versionGates(project, agent, number) });
      void queryClient.invalidateQueries({ queryKey: keys.gates });
      void queryClient.invalidateQueries({ queryKey: keys.fleet });
    },
  });
}

/** A new version like ``spec`` with another model; the same spec gives the same version. */
export function useCopyWithModel(agent: { project: string; slug: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ spec, model }: { spec: Version['spec']; model: string }) =>
      (
        await api.POST('/api/v1/agents/{agent}/versions', {
          params: { path: { agent: agent.slug }, query: { project: agent.project } },
          body: { ...spec, model },
        })
      ).data!,
    onSuccess: () => {
      // The page needs the copy in the list before it shows it.
      void queryClient.invalidateQueries({ queryKey: keys.fleet });
      return queryClient.invalidateQueries({ queryKey: keys.versions(agent.project, agent.slug) });
    },
  });
}

export interface ChangeStage {
  project: string;
  agent: string;
  number: number;
  stage: Stage;
  reason?: string;
}

export function useChangeStage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ project, agent, number, stage, reason = '' }: ChangeStage) =>
      (
        await api.POST('/api/v1/agents/{agent}/versions/{number}/stage', {
          params: { path: { agent, number }, query: { project } },
          body: { stage, reason },
        })
      ).data,
    onSuccess: (_, { project, agent }) => {
      void queryClient.invalidateQueries({ queryKey: keys.agent(project, agent) });
      void queryClient.invalidateQueries({ queryKey: keys.versions(project, agent) });
      void queryClient.invalidateQueries({ queryKey: keys.agents });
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
  const queryClient = useQueryClient();
  return useMutation({
    /** ``versionId``: the saved workflow version that ``workflow`` is equal to. */
    mutationFn: async ({ workflow, versionId = null }: { workflow: Workflow; versionId?: number | null }) =>
      (await api.POST('/api/v1/runs', { body: { workflow, params: {}, workflow_version_id: versionId } })).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['runs', 'list'] }),
  });
}

export interface RunPageData {
  runs: RunSummary[];
  total: number;
}

/** One page of the newest runs; with ``workflowId``, of one saved workflow. */
export function useRuns(workflowId: number | null, offset: number, limit: number) {
  return useQuery({
    queryKey: keys.runs(workflowId, offset, limit),
    queryFn: async (): Promise<RunPageData> => {
      const { data, response } = await api.GET('/api/v1/runs', { params: { query: { limit, offset, workflow_id: workflowId } } });
      const runs = data ?? [];
      return { runs, total: Number(response.headers.get('X-Total-Count') ?? runs.length) };
    },
    // A run that has not ended changes: the list follows it.
    refetchInterval: (query) => (query.state.data?.runs.some((run) => run.status === 'queued' || run.status === 'running') ? 2_000 : false),
    placeholderData: keepPreviousData,
  });
}

/** Stops a queued or running run; the record of its gate gets STOPPED. */
export function useStopRun() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (runId: string) => (await api.POST('/api/v1/runs/{run_id}/stop', { params: { path: { run_id: runId } } })).data,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['runs'] });
      void queryClient.invalidateQueries({ queryKey: keys.gates });
      void queryClient.invalidateQueries({ queryKey: keys.agents });
      void queryClient.invalidateQueries({ queryKey: keys.fleet });
    },
  });
}

function useHoldRun(action: 'pause' | 'resume') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (runId: string) => {
      const params = { params: { path: { run_id: runId } } };
      if (action === 'pause') await api.POST('/api/v1/runs/{run_id}/pause', params);
      else await api.POST('/api/v1/runs/{run_id}/resume', params);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['runs'] });
      void queryClient.invalidateQueries({ queryKey: keys.gates });
    },
  });
}

/** Holds a run; it keeps its id and its answers. */
export const usePauseRun = () => useHoldRun('pause');
/** Lets a paused run go on. */
export const useResumeRun = () => useHoldRun('resume');

/** A new run that keeps the answers of a stopped or failed one. */
export function useContinueRun() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (runId: string) => (await api.POST('/api/v1/runs/{run_id}/continue', { params: { path: { run_id: runId } } })).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['runs', 'list'] }),
  });
}

export function useRunComparison(a: string, b: string) {
  return useQuery({
    queryKey: keys.runComparison(a, b),
    enabled: Boolean(a && b),
    queryFn: async (): Promise<RunComparison> => (await api.GET('/api/v1/runs/compare', { params: { query: { a, b } } })).data as RunComparison,
  });
}

/** An agent version spec from the nodes of a run. */
export function useVersionSpecDraft(runId: string) {
  return useQuery({
    queryKey: keys.versionSpecDraft(runId),
    enabled: Boolean(runId),
    queryFn: async (): Promise<VersionSpecDraft> =>
      (await api.GET('/api/v1/runs/{run_id}/version-spec', { params: { path: { run_id: runId } } })).data!,
  });
}

export function useGateComparison(a: number, b: number) {
  return useQuery({
    queryKey: keys.gateComparison(a, b),
    enabled: a > 0 && b > 0,
    queryFn: async (): Promise<GateComparison> => (await api.GET('/api/v1/gates/compare', { params: { query: { a, b } } })).data as GateComparison,
  });
}

export function useSavedWorkflows() {
  return useQuery({
    queryKey: keys.savedWorkflows,
    queryFn: async (): Promise<SavedWorkflow[]> => (await api.GET('/api/v1/workflows')).data ?? [],
  });
}

export function useSavedWorkflow(id: number | null) {
  return useQuery({
    queryKey: keys.savedWorkflow(id ?? 0),
    enabled: id !== null,
    queryFn: async (): Promise<SavedWorkflowDetail> =>
      (await api.GET('/api/v1/workflows/{workflow_id}', { params: { path: { workflow_id: id ?? 0 } } })).data!,
  });
}

export function useSavedWorkflowVersion(id: number | null, number: number | null) {
  return useQuery({
    queryKey: keys.savedWorkflowVersion(id ?? 0, number ?? 0),
    enabled: id !== null && number !== null,
    staleTime: Infinity,
    queryFn: async (): Promise<SavedWorkflowVersion> =>
      (
        await api.GET('/api/v1/workflows/{workflow_id}/versions/{number}', {
          params: { path: { workflow_id: id ?? 0, number: number ?? 0 } },
        })
      ).data!,
  });
}

export interface WorkflowToSave {
  /** The saved workflow to add a version to; null makes a new one. */
  id: number | null;
  workflow: Workflow;
  layout: Record<string, { x: number; y: number }>;
  note: string;
}

/** Saves a version: the same workflow gives the existing version. */
export function useSaveWorkflow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, workflow, layout, note }: WorkflowToSave): Promise<{ workflowId: number; version: SavedWorkflowVersionCreated }> => {
      if (id === null) {
        const created = (await api.POST('/api/v1/workflows', { body: { workflow, layout, note, description: '' } })).data!;
        return { workflowId: created.id, version: { ...created.latest, created: true } };
      }
      const version = (
        await api.POST('/api/v1/workflows/{workflow_id}/versions', {
          params: { path: { workflow_id: id } },
          body: { workflow, layout, note },
        })
      ).data!;
      return { workflowId: id, version };
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.savedWorkflows }),
  });
}

export function useProviders() {
  return useQuery({
    queryKey: keys.providers,
    queryFn: async (): Promise<ProviderReport> => (await api.GET('/api/v1/admin/providers')).data!,
    retry: false,
  });
}

export function useSetAllowlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { allowlist: string[]; reason: string }): Promise<ProviderReport> =>
      (await api.PUT('/api/v1/admin/egress', { body })).data!,
    onSuccess: (report) => queryClient.setQueryData(keys.providers, report),
  });
}

export function usePrices() {
  return useQuery({
    queryKey: keys.prices,
    queryFn: async (): Promise<PriceList> => (await api.GET('/api/v1/admin/prices')).data!,
  });
}

export function useSetPrices() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: PriceList): Promise<PriceList> => (await api.PUT('/api/v1/admin/prices', { body })).data!,
    onSuccess: (prices) => queryClient.setQueryData(keys.prices, prices),
  });
}

export function useProjects(archived = false) {
  return useQuery({
    queryKey: [...keys.projects, archived],
    queryFn: async (): Promise<Project[]> =>
      (await api.GET('/api/v1/projects', { params: { query: { archived } } })).data ?? [],
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: ProjectCreate): Promise<Project> => (await api.POST('/api/v1/projects', { body })).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.projects }),
  });
}

export function useUpdateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ slug, ...body }: ProjectUpdate & { slug: string }): Promise<Project> =>
      (await api.PATCH('/api/v1/projects/{slug}', { params: { path: { slug } }, body })).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.projects }),
  });
}

export function useAgentDatasets(project: string, agent: string) {
  return useQuery({
    queryKey: keys.agentDatasets(project, agent),
    queryFn: async (): Promise<AgentDatasets> =>
      (await api.GET('/api/v1/agents/{agent}/datasets', { params: { path: { agent }, query: { project } } })).data!,
  });
}

/** A copy of the suite's dataset; the agent's gates read it from now on. */
export function useNewGoldenSet(project: string, agent: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string): Promise<AgentDatasets> =>
      (
        await api.POST('/api/v1/agents/{agent}/datasets', {
          params: { path: { agent }, query: { project } },
          body: { name, description: '' },
        })
      ).data!,
    onSuccess: (datasets) => {
      queryClient.setQueryData(keys.agentDatasets(project, agent), datasets);
      void queryClient.invalidateQueries({ queryKey: keys.gateSettings(project, agent) });
      void queryClient.invalidateQueries({ queryKey: ['assets'] });
    },
  });
}

export function useImports() {
  return useQuery({
    queryKey: keys.imports,
    queryFn: async (): Promise<ImportRecord[]> => (await api.GET('/api/v1/imports')).data ?? [],
  });
}

export function useImport(id: number | null) {
  return useQuery({
    queryKey: keys.traceImport(id ?? 0),
    enabled: id !== null,
    queryFn: async (): Promise<ImportDetail> =>
      (await api.GET('/api/v1/imports/{import_id}', { params: { path: { import_id: id ?? 0 } } })).data!,
  });
}

export function useUploadTraces() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ format, file }: { format: TraceFormat; file: File }): Promise<ImportDetail> => {
      const form = new FormData();
      form.set('format', format);
      form.set('file', file);
      return (
        await api.POST('/api/v1/imports', {
          // The form replaces the typed body; the server validates it.
          body: {} as never,
          bodySerializer: () => form,
        })
      ).data!;
    },
    onSuccess: (detail) => {
      queryClient.setQueryData(keys.traceImport(detail.id), detail);
      void queryClient.invalidateQueries({ queryKey: keys.imports, exact: true });
    },
  });
}

export function useMapImport(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (fields: Record<string, string>): Promise<ImportMapped> =>
      (await api.PUT('/api/v1/imports/{import_id}/mapping', { params: { path: { import_id: id } }, body: { fields } })).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.imports }),
  });
}

export function useCandidates(id: number, status: CandidateStatus | 'all') {
  return useQuery({
    queryKey: keys.candidates(id, status),
    queryFn: async (): Promise<CandidateRecord[]> =>
      (
        await api.GET('/api/v1/imports/{import_id}/candidates', {
          params: { path: { import_id: id }, query: { status: status === 'all' ? undefined : status, limit: 1000 } },
        })
      ).data ?? [],
  });
}

export function useUpdateCandidate(importId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      fields,
      status,
    }: {
      id: number;
      fields?: Record<string, unknown>;
      status?: 'pending' | 'rejected';
    }): Promise<CandidateRecord> =>
      (await api.PATCH('/api/v1/candidates/{candidate_id}', { params: { path: { candidate_id: id } }, body: { fields, status } }))
        .data!,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...keys.imports, importId] });
      void queryClient.invalidateQueries({ queryKey: keys.imports, exact: true });
    },
  });
}

export interface AcceptCandidates {
  candidate_ids: number[];
  dataset_id?: number | null;
  new_dataset_name?: string | null;
  suite?: string | null;
  note: string;
}

export function useAcceptCandidates(importId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: AcceptCandidates): Promise<AcceptResult> =>
      (await api.POST('/api/v1/imports/{import_id}/accept', { params: { path: { import_id: importId } }, body })).data!,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.imports });
      void queryClient.invalidateQueries({ queryKey: ['assets'] });
    },
  });
}

// ------------------------------------------------------------- Stage 3

export function useProjectMembers(project: string, enabled = true) {
  return useQuery({
    queryKey: keys.projectMembers(project),
    enabled,
    queryFn: async (): Promise<ProjectMember[]> =>
      (await api.GET('/api/v1/projects/{slug}/members', { params: { path: { slug: project } } })).data ?? [],
  });
}

export function useSetProjectMember(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ username, role }: { username: string; role: ProjectRole }): Promise<ProjectMember[]> =>
      (
        await api.PUT('/api/v1/projects/{slug}/members/{username}', {
          params: { path: { slug: project, username } },
          body: { role },
        })
      ).data ?? [],
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['projects', project] }),
  });
}

export function useRemoveProjectMember(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (username: string): Promise<void> => {
      await api.DELETE('/api/v1/projects/{slug}/members/{username}', { params: { path: { slug: project, username } } });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['projects', project] }),
  });
}

/** Who did what in a project, newest first; `user` and `kind` narrow it. */
export function useProjectActivity(project: string, user = '', kind = '') {
  return useQuery({
    queryKey: keys.projectActivity(project, user, kind),
    queryFn: async (): Promise<AuditEntry[]> =>
      (
        await api.GET('/api/v1/projects/{slug}/activity', {
          params: { path: { slug: project }, query: { user: user || undefined, kind: kind || undefined, limit: 100 } },
        })
      ).data ?? [],
  });
}

export function useNotes(project: string, targetKind: NoteTarget, target: string) {
  return useQuery({
    queryKey: keys.notes(project, targetKind, target),
    queryFn: async (): Promise<NoteRecord[]> =>
      (await api.GET('/api/v1/notes', { params: { query: { project, target_kind: targetKind, target } } })).data ?? [],
  });
}

/** Every note that needs an answer and has none, of the projects that the user reads. */
export function useOpenNotes() {
  return useQuery({
    queryKey: ['notes', 'open'],
    queryFn: async (): Promise<NoteRecord[]> => (await api.GET('/api/v1/notes', { params: { query: { project: '*', open: true } } })).data ?? [],
  });
}

/** One change of notes; every list of notes reads again. */
function useNoteChange<Input, Output>(send: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: send, onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notes'] }) });
}

export function useAddNote() {
  return useNoteChange(async ({ project, body }: { project: string; body: NoteCreate }) => (await api.POST('/api/v1/notes', { params: { query: { project } }, body })).data!);
}

export function useChangeNote() {
  return useNoteChange(async ({ id, body }: { id: number; body: NoteChange }) => (await api.PATCH('/api/v1/notes/{note_id}', { params: { path: { note_id: id } }, body })).data!);
}

export function useSolveNote() {
  return useNoteChange(async ({ id, solved }: { id: number; solved: boolean }) => (await api.POST('/api/v1/notes/{note_id}/solve', { params: { path: { note_id: id } }, body: { solved } })).data!);
}

export function useRemoveNote() {
  return useNoteChange(async (id: number) => {
    await api.DELETE('/api/v1/notes/{note_id}', { params: { path: { note_id: id } } });
  });
}

/** G7: one version of a golden set is official; null clears it. */
export function useMarkOfficial(assetId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ version, reason }: { version: number | null; reason: string }): Promise<AssetDetail> =>
      (
        await api.PUT('/api/v1/assets/{asset_id}/official', {
          params: { path: { asset_id: assetId } },
          body: { version, reason },
        })
      ).data!,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['assets'] }),
  });
}

export function useProviderAccess() {
  return useQuery({
    queryKey: keys.providerAccess,
    queryFn: async (): Promise<ProviderAccess[]> => (await api.GET('/api/v1/admin/provider-access')).data ?? [],
  });
}

/** The names of all projects, for an admin who opens a provider to some of them. */
export function useProviderProjects() {
  return useQuery({
    queryKey: [...keys.providerAccess, 'projects'],
    queryFn: async (): Promise<ProjectName[]> => (await api.GET('/api/v1/admin/provider-projects')).data ?? [],
  });
}

export function useSetProviderAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ provider, projects, reason }: { provider: string; projects: string[] | null; reason: string }) =>
      (
        await api.PUT('/api/v1/admin/provider-access/{provider}', {
          params: { path: { provider } },
          body: { projects, reason },
        })
      ).data ?? [],
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: keys.providerAccess }),
  });
}
