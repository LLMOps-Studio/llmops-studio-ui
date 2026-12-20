import { StudioApi } from '../api/client';
import { MEMORY_LAB_URL, PROMPTOPS_LAB_URL, RAG_LAB_URL, REVIEW_LAB_URL, SCHEMA_LAB_URL } from '../lib/config';
import { projectSelection } from '../projects/selection';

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
 * calls them through the studio (`/api/v1/labs/<lab>`), which checks the
 * role in the selected project, the provider of the model and the files.
 * The lab's own docs stay at its URL from /config.js.
 */
export class LabApi {
  private static readonly SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

  constructor(
    readonly lab: string,
    private readonly directUrl: string,
  ) {}

  get baseUrl(): string {
    return `${window.location.origin}/api/v1/labs/${this.lab}`;
  }

  get docsUrl(): string {
    return `${this.directUrl}/docs`;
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
    const headers = new Headers(init.headers);
    if (!LabApi.SAFE_METHODS.has(init.method ?? 'GET')) {
      const token = StudioApi.readCookie(StudioApi.CSRF_COOKIE);
      if (token) headers.set(StudioApi.CSRF_HEADER, token);
    }
    let response: Response;
    try {
      const request = new Request(this.baseUrl + path, { ...init, headers, credentials: 'same-origin' });
      response = await globalThis.fetch(await projectSelection.scope(request));
    } catch {
      throw new LabError(0, `The ${this.lab} lab does not answer. Is it running?`);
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
  rag: new LabApi('rag', RAG_LAB_URL),
  prompt: new LabApi('prompt', PROMPTOPS_LAB_URL),
  schema: new LabApi('schema', SCHEMA_LAB_URL),
  memory: new LabApi('memory', MEMORY_LAB_URL),
  review: new LabApi('review', REVIEW_LAB_URL),
};
