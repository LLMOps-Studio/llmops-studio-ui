import { expect, request as playwright, type APIRequestContext } from '@playwright/test';

/**
 * A small golden set for the gates of a spec, when E2E_GATE_ROWS is set.
 *
 * The free Groq plan gives 100 requests a day for each model, and one
 * chat gate reads 40 items two times. With E2E_GATE_ROWS=10, a gate reads
 * 10 items of its suite's dataset, picked at equal steps so both labels
 * (and clean and unsafe code) are in it. The gate then sends 20 requests.
 *
 * The suite needs 30 items for a verdict, so these gates end with
 * NOT_ENOUGH_DATA: they show that the model path works end to end. The
 * verdicts need the full suites (a run with the local model).
 *
 * The set is a normal dataset of the project, and the agent's gate
 * settings select it: the product does not change.
 */
export class GateRows {
  static readonly ROWS = Number(process.env.E2E_GATE_ROWS ?? 0);
  static readonly BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
  static readonly SAMPLE_LIMIT = 50;

  private constructor(
    private readonly context: APIRequestContext,
    private readonly csrf: string,
  ) {}

  static get active(): boolean {
    return GateRows.ROWS > 0;
  }

  /**
   * Signs in as a user that may change the agent's gate settings; null
   * when E2E_GATE_ROWS is not set.
   */
  static async open(username: string, password: string): Promise<GateRows | null> {
    if (!GateRows.active) return null;
    const context = await playwright.newContext({ baseURL: GateRows.BASE_URL });
    const response = await context.post('/api/v1/auth/login', { data: { username, password } });
    expect(response.ok(), `${username} signs in: ${await response.text()}`).toBeTruthy();
    const cookies = (await context.storageState()).cookies;
    return new GateRows(context, cookies.find((cookie) => cookie.name === 'studio_csrf')?.value ?? '');
  }

  /**
   * When E2E_GATE_ROWS is set, the next gates of the agent read the small
   * set of ``suite``. Returns its rows, or null.
   */
  static async apply(user: [string, string], project: string, agent: string, suite: string): Promise<Record<string, unknown>[] | null> {
    const rows = await GateRows.open(...user);
    if (!rows) return null;
    try {
      return await rows.useFor(project, agent, suite);
    } finally {
      await rows.close();
    }
  }

  /** The next gates of the agent read the small set of ``suite``. */
  async useFor(project: string, agent: string, suite: string): Promise<Record<string, unknown>[]> {
    const detail = await this.json('GET', `/api/v1/suites/${suite}`);
    // The suite names its file under the datasets directory (suites/chat.jsonl).
    const path = String(detail.suite.dataset.path);
    const sample = await this.json('GET', `/api/v1/datasets/sample?path=${encodeURIComponent(path)}&limit=${GateRows.SAMPLE_LIMIT}`);
    const rows = GateRows.spread(sample.rows as Record<string, unknown>[], GateRows.ROWS);
    const version = await this.dataset(project, `e2e-${suite}-${rows.length}`, rows);
    await this.json('PUT', `/api/v1/agents/${agent}/gate-settings?project=${project}`, { suite, dataset_version_id: version });
    return rows;
  }

  async close(): Promise<void> {
    await this.context.dispose();
  }

  /** ``count`` rows at equal steps from the first to the last. */
  static spread<T>(rows: T[], count: number): T[] {
    if (rows.length <= count) return rows;
    return Array.from({ length: count }, (_, index) => rows[Math.round((index * (rows.length - 1)) / (count - 1))]);
  }

  /** The version id of the set: the same rows give the same version. */
  private async dataset(project: string, name: string, rows: Record<string, unknown>[]): Promise<number> {
    const file = { name: `${name}.jsonl`, mimeType: 'application/jsonl', buffer: Buffer.from(rows.map((row) => JSON.stringify(row)).join('\n') + '\n') };
    const assets: { id: number; name: string }[] = await this.json('GET', `/api/v1/assets?kind=dataset&project=${project}`);
    const found = assets.find((asset) => asset.name === name);
    const response = found
      ? await this.context.post(`/api/v1/assets/${found.id}/versions`, { headers: { 'X-CSRF-Token': this.csrf }, multipart: { file } })
      : await this.context.post(`/api/v1/assets?project=${project}`, { headers: { 'X-CSRF-Token': this.csrf }, multipart: { kind: 'dataset', name, file } });
    expect(response.ok(), `upload ${name}: ${await response.text()}`).toBeTruthy();
    // A new version answers with the version; a new dataset with the dataset.
    const body = await response.json();
    return found ? body.id : body.latest.id;
  }

  private async json(method: string, path: string, data?: unknown) {
    const response = await this.context.fetch(path, { method, data, headers: method === 'GET' ? {} : { 'X-CSRF-Token': this.csrf } });
    expect(response.ok(), `${method} ${path}: ${response.status()} ${await response.text()}`).toBeTruthy();
    return response.json();
  }
}
