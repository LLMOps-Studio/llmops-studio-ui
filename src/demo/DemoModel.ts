import type { CheckSummary, GateRun, GateSummary, RateSummary, Suite, VersionSpec } from '../api/types';
import { t } from '../i18n';
import { DemoData } from './data';

export interface Figures {
  verdict: string;
  summary: GateSummary;
  usage: GateRun['usage'];
}

/** What a gate asks: its limits, and the live version that it compares with. */
export interface Limits {
  rates: Record<string, number>;
  p95: number | null;
  baseline?: VersionSpec | null;
}

/**
 * The sample models of the demo. Nothing here asks a real model: a rule makes
 * the answers and the figures, the same ones each time for the same version.
 * A stronger model and a longer prompt do better, as they do in life.
 */
export class DemoModel {
  private static readonly SKILL: Record<string, [right: number, seconds: number]> = {
    'groq-gpt-oss-120b': [0.97, 0.7],
    'qwen2.5:7b': [0.94, 1.3],
    'qwen2.5-coder:7b': [0.91, 1.4],
    'llama3.2:3b': [0.87, 0.5],
    'llama3.2:1b': [0.62, 0.3],
  };
  /** How much easier or harder a check is than the right answer. */
  private static readonly EASE: Record<string, number> = { json_valid: 0.09, schema_valid: 0.06, enum_valid: 0.07, determinism: 0.07, security_recall: -0.05, finding_precision: -0.07, judge: 0.01, service: 0.03 };
  private static readonly DAYS = 14;
  private static readonly CALLS = 500;

  static skill(model: string): [right: number, seconds: number] {
    return DemoModel.SKILL[model] ?? [0.85, 0.9];
  }

  /** 0 to 1, the same for the same text. */
  static chance(text: string): number {
    let hash = 2166136261;
    for (const letter of text) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
    return ((hash >>> 0) % 1000) / 1000;
  }

  static figures(spec: Pick<VersionSpec, 'model' | 'prompt'>, limits: Limits, rows: number, minimum = 30): Figures {
    const [, seconds] = DemoModel.skill(spec.model);
    const rates = Object.keys(limits.rates).map((name) => DemoModel.rate(spec, name, rows));
    const checks: CheckSummary[] = rates.map((rate) => DemoData.check(rate, limits.rates[rate.name], minimum));
    const latency = { n: rows, p50: seconds, p95: Math.round(seconds * 260) / 100, ttft_n: rows, ttft_p50: seconds / 3, ttft_p95: seconds / 1.5, tokens_per_s: Math.round(48 / seconds) };
    if (limits.p95) checks.push({ name: 'latency_p95', kind: 'latency', verdict: rows < 20 ? 'NOT_ENOUGH_DATA' : latency.p95 <= limits.p95 ? 'PASS' : 'FAIL', n: rows, observed: latency.p95, threshold: limits.p95 });
    const match = rates.find((rate) => rate.name === 'match');
    if (limits.baseline && match) {
      const difference = Math.round((match.proportion - DemoModel.rate(limits.baseline, 'match', rows).proportion) * 1000) / 1000;
      checks.push({ name: 'vs_baseline:match', kind: 'paired', verdict: rows < minimum ? 'NOT_ENOUGH_DATA' : difference < -0.05 ? 'FAIL' : 'PASS', n: rows, observed: difference, threshold: -0.05, difference });
    }
    const verdicts = checks.map((check) => check.verdict);
    const provider = spec.model.startsWith('groq') ? 'groq' : 'ollama';
    const tokens = rows * 180;
    const usage = { prompt_tokens: tokens, completion_tokens: Math.round(tokens / 6), cost: provider === 'groq' ? 0.0042 : null };
    return {
      verdict: verdicts.includes('FAIL') ? 'FAIL' : verdicts.includes('NOT_ENOUGH_DATA') ? 'NOT_ENOUGH_DATA' : 'PASS',
      summary: { rates, checks, latency },
      usage: { ...usage, models: [{ model: spec.model, provider, calls: rows, ...usage }] },
    };
  }

  private static rate({ model, prompt }: Pick<VersionSpec, 'model' | 'prompt'>, name: string, rows: number): RateSummary {
    const text = `${prompt?.system ?? ''}${prompt?.template ?? ''}`;
    const care = text.length > 200 ? 0.07 : text.length > 90 ? 0.02 : 0;
    const right = DemoModel.skill(model)[0] + care + (DemoModel.EASE[name] ?? 0) + (DemoModel.chance(model + text + name) - 0.5) * 0.05;
    return DemoData.rate(name, Math.min(rows, Math.max(0, Math.round(right * rows))), rows);
  }

  /** A sample answer to a question of the Try page or a lab. */
  static answer(question: string, model: string, context = ''): string {
    const day = question.match(/(?:day|gün)\D{0,3}(\d+)|(\d+)(?:\.|st|nd|rd|th)?\s*(?:day|gün)/i);
    const calls = question.match(/(\d+)\s*(?:API\s*)?(?:calls|çağrı)/i);
    if (day || calls) {
      const days = Number(day?.[1] ?? day?.[2] ?? 0);
      const used = Number(calls?.[1] ?? 0);
      const allowed = days <= DemoModel.DAYS && used <= DemoModel.CALLS;
      // The smallest model often mixes up the two limits.
      const says = model.includes('1b') && DemoModel.chance(question) > 0.4 ? !allowed : allowed;
      if (says) return t('Yes, a full refund. Day {0} is within 14 days and {1} calls are within 500.', days, used);
      return days > DemoModel.DAYS ? t('No. Day {0} is after the 14 days of the policy.', days) : t('No. {0} calls are more than the 500 of the policy.', used);
    }
    const words = new Set(question.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []);
    const best = context
      .split(/(?<=[.!?])\s+/)
      .map((sentence) => ({ sentence, hits: (sentence.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []).filter((word) => words.has(word)).length }))
      .sort((a, b) => b.hits - a.hits)[0];
    if (best?.hits) return best.sentence.trim();
    return t('I need two facts for a refund: the day of the cancellation and the number of API calls. Can you send them?');
  }

  static seconds(question: string, model: string): number {
    return Math.round(DemoModel.skill(model)[1] * (0.8 + DemoModel.chance(question + model)) * 100) / 100;
  }
}
