import type { FleetEntry, GateRun, Me, Project, Run } from '../api/types';

/** API records as the studio sends them, for page tests. */
export const ME: Me = {
  user_id: 2,
  username: 'lead',
  display_name: 'Lead',
  is_admin: false,
  roles: { support: 'lead' },
  permissions: { support: ['agent.read', 'gate.read', 'gate.run', 'version.promote'] },
  admin_permissions: [],
  project_roles: {},
  project_permissions: {},
};

export const FAILED_GATE: GateRun = {
  id: 7,
  version: 'support/triage@v2',
  baseline: 'support/triage@v1',
  suite: 'extraction@1',
  suite_hash: 'adca14f103342b3f8acf7b4d6052e9e9423f5c595261501da4781a8a77b4486a',
  run_id: 'run-7',
  verdict: 'FAIL',
  created_by: 'lead',
  created_at: '2026-12-05T10:42:36Z',
  reused: false,
  can_continue: false,
  trigger: 'manual',
  summary: {
    rates: [
      { name: 'json_valid', k: 40, n: 40, proportion: 1, lower: 0.912, upper: 1 },
      { name: 'match', k: 24, n: 40, proportion: 0.6, lower: 0.446, upper: 0.737 },
    ],
    latency: { n: 40, p50: 0.61, p95: 1.71, ttft_n: 0 },
    checks: [
      { name: 'json_valid', kind: 'rate', verdict: 'PASS', n: 40, observed: 0.912, threshold: 0.9 },
      { name: 'match', kind: 'rate', verdict: 'FAIL', n: 40, observed: 0.446, threshold: 0.7 },
      { name: 'latency_p95', kind: 'latency', verdict: 'PASS', n: 40, observed: 1.71, threshold: 10 },
      { name: 'vs_baseline:match', kind: 'paired', verdict: 'FAIL', n: 40, observed: 0.012, threshold: 0.05 },
    ],
  },
};

export const RUN: Run = {
  id: 'run-7',
  can_continue: false,
  workflow_name: 'gate',
  status: 'succeeded',
  params: {},
  error: null,
  created_at: '2026-12-05T10:42:36Z',
  finished_at: '2026-12-05T10:44:01Z',
  workflow: { name: 'gate', nodes: [], edges: [] } as unknown as Run['workflow'],
  nodes: [
    {
      node_id: 'gate',
      node_type: 'gate',
      status: 'succeeded',
      attempts: 1,
      duration_s: 0.02,
      started_at: null,
      finished_at: null,
      outputs: null,
      error_type: null,
      error_message: null,
    },
  ],
};

export const FLEET: FleetEntry[] = [
  {
    ref: 'support/triage@v1',
    project: 'support',
    team: 'support',
    agent: 'triage',
    agent_type: 'extraction',
    number: 1,
    stage: 'production',
    model: 'llama3.2:3b',
    failing: false,
    not_checked: false,
    gate: { ...FAILED_GATE, id: 5, version: 'support/triage@v1', baseline: null, verdict: 'PASS' },
  },
  {
    ref: 'support/triage@v2',
    project: 'support',
    team: 'support',
    agent: 'triage',
    agent_type: 'extraction',
    number: 2,
    stage: 'candidate',
    model: 'qwen2.5:7b',
    failing: false,
    not_checked: false,
    gate: FAILED_GATE,
  },
];

/** The project list of every page test: the team project "support". */
export const PROJECTS: Project[] = [
  {
    slug: 'support',
    name: 'Support',
    description: '',
    kind: 'team',
    team: 'support',
    owner: null,
    archived: false,
    created_at: '2026-12-15T10:00:00Z',
    counts: { agents: 1, datasets: 0, corpora: 0, prompts: 0, workflows: 0 },
    member: true,
    role: 'lead',
  },
];
