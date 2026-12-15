import { MEMORY_LAB_URL, PROMPTOPS_LAB_URL, RAG_LAB_URL, REVIEW_LAB_URL, SCHEMA_LAB_URL } from '../lib/config';

/** An error answer of a lab API, with FastAPI's "detail" as the message. */
export class LabError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'LabError';
  }
}

/**
 * Client of one lab API. The labs run as separate services; the browser
 * calls them directly at the URL from /config.js.
 */
export class LabApi {
  constructor(readonly baseUrl: string) {}

  get docsUrl(): string {
    return `${this.baseUrl}/docs`;
  }

  get<T>(path: string, query?: Record<string, string>): Promise<T> {
    const search = query ? `?${new URLSearchParams(query)}` : '';
    return this.send<T>(path + search, { method: 'GET' });
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return this.send<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  upload<T>(path: string, file: File): Promise<T> {
    const form = new FormData();
    form.append('file', file);
    return this.send<T>(path, { method: 'POST', body: form });
  }

  private async send<T>(path: string, init: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await globalThis.fetch(new Request(this.baseUrl + path, init));
    } catch {
      throw new LabError(0, `The lab at ${this.baseUrl} does not answer. Is it running?`);
    }
    const body = await response.json().catch(() => undefined);
    if (!response.ok) throw new LabError(response.status, LabApi.detail(body) ?? `HTTP ${response.status}`);
    return body as T;
  }

  private static detail(body: unknown): string | undefined {
    const detail = (body as { detail?: unknown } | undefined)?.detail;
    if (typeof detail === 'string') return detail;
    // A 422 of FastAPI: a list of {loc, msg}.
    if (Array.isArray(detail)) return detail.map((item: { msg?: string }) => item.msg).join('; ');
    return undefined;
  }
}

export const LABS = {
  rag: new LabApi(RAG_LAB_URL),
  prompt: new LabApi(PROMPTOPS_LAB_URL),
  schema: new LabApi(SCHEMA_LAB_URL),
  memory: new LabApi(MEMORY_LAB_URL),
  review: new LabApi(REVIEW_LAB_URL),
};
