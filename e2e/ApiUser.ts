import { expect, request as playwright, type APIRequestContext, type APIResponse } from '@playwright/test';

/** One signed-in user of the API: the session cookie and the CSRF token. */
export class ApiUser {
  private constructor(
    readonly username: string,
    private readonly context: APIRequestContext,
    private readonly csrf: string,
  ) {}

  static async signIn(username: string, password: string): Promise<ApiUser> {
    const context = await playwright.newContext({ baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000' });
    const response = await context.post('/api/v1/auth/login', { data: { username, password } });
    expect(response.ok(), `${username} signs in: ${await response.text()}`).toBeTruthy();
    const cookies = (await context.storageState()).cookies;
    return new ApiUser(username, context, cookies.find((cookie) => cookie.name === 'studio_csrf')?.value ?? '');
  }

  fetch(method: string, path: string, data?: unknown): Promise<APIResponse> {
    return this.context.fetch(path, { method, data, headers: method === 'GET' ? {} : { 'X-CSRF-Token': this.csrf } });
  }

  /** The JSON body; the call must succeed. */
  async ok(method: string, path: string, data?: unknown) {
    const response = await this.fetch(method, path, data);
    expect(response.ok(), `${this.username} ${method} ${path}: ${response.status()} ${await response.text()}`).toBeTruthy();
    return response.status() === 204 ? null : response.json();
  }

  async status(method: string, path: string, data?: unknown): Promise<number> {
    return (await this.fetch(method, path, data)).status();
  }

  async close(): Promise<void> {
    await this.context.dispose();
  }
}
