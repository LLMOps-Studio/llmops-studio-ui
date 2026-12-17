/** Request and answer shapes of the lab APIs (see each lab's /docs). */

export interface Interval {
  lower: number;
  upper: number;
}

// RAG lab
export interface RagRow {
  run_name: string;
  chunk_size: number;
  chunk_overlap: number;
  model: string;
  latency_p50: number;
  latency_p95: number;
  latency_p99: number;
  latency_n: number;
  avg_faithfulness: number;
  avg_relevance: number;
  vram_mb: number;
  // The judge model: its calls, time and tokens, apart from the model under test.
  judge_model?: string;
  judge_calls?: number;
  judge_latency_p50?: number | null;
  judge_latency_p95?: number | null;
  judge_prompt_tokens?: number;
  judge_completion_tokens?: number;
  quality: number;
  pareto: boolean;
}

export interface RagBenchmark {
  experiment_name: string;
  best_run: string | null;
  results: RagRow[];
}

export interface ExtractedDocument {
  filename: string;
  text: string;
  characters: number;
}

// Prompt lab
export interface PromptVersion {
  version: string;
  name: string;
  description: string;
  input_variables: string[];
  template: string;
  source: 'builtin' | 'saved';
}

export interface PromptRun {
  outputs: string[];
  identical: number;
  latency_p50_s: number;
  model: string;
}

export interface PromptDiff {
  base: string;
  head: string;
  lines: { op: ' ' | '-' | '+'; text: string }[];
}

export interface LeaderboardRow {
  prompt_version: string;
  model: string;
  avg_faithfulness: number;
  avg_relevance: number;
  avg_hallucination: number;
  hallucination_ci_lower: number;
  hallucination_ci_upper: number;
  determinism_rate: number;
  determinism_rate_ci_lower: number;
  determinism_rate_ci_upper: number;
  latency_p95_seconds: number;
  n: number;
}

// Schema lab
export type FieldType = 'string' | 'integer' | 'number' | 'boolean' | 'array' | 'enum';

export interface SchemaField {
  name: string;
  type: FieldType;
  description: string;
  required: boolean;
  enum_values?: string[] | null;
}

export interface Extraction {
  extracted_data: Record<string, unknown>;
  model: string;
  latency_s: number;
}

export interface ProbeReport {
  model: string;
  n: number;
  refused: number;
  refusal_rate: number;
  ci_lower: number;
  ci_upper: number;
  samples: { input: string; outcome: 'refused' | 'invented'; output: Record<string, unknown> | null; error: string | null }[];
}

// Memory lab
export interface ChatReply {
  response: string;
  session_id: string;
  saved_fact: string | null;
  recalled_facts: string[];
}

export interface ConsistencyReport {
  turn_results: {
    scenario_name: string;
    turn_index: number;
    message: string;
    response: string;
    expected_facts: string[] | null;
    consistent: boolean | null;
  }[];
  consistent_count: number;
  total_recall_turns: number;
  consistency_rate: number;
  consistency_rate_ci_lower: number;
  consistency_rate_ci_upper: number;
}

// Review lab
export interface ReviewFinding {
  severity: 'high' | 'medium' | 'low';
  agent: 'security' | 'style' | 'performance';
  line: number | null;
  rule: string;
  message: string;
  // Who found it: an analyzer, or the model.
  source: 'bandit' | 'pylint' | 'ast' | 'llm';
}

export interface ReviewResult {
  review: string;
  model: string;
  findings: ReviewFinding[];
  steps: { agent: string; findings: number; seconds: number; error: string | null }[];
}
