import type { APIRequestContext } from '@playwright/test';

/** Makes a team, an agent and a version through the API, as an admin. */
export class StudioSeed {
  readonly team = `demo-${Date.now().toString(36)}`;
  readonly agent = 'refund-bot';

  constructor(
    private readonly request: APIRequestContext,
    private readonly model: string,
  ) {}

  async signIn(username: string, password: string): Promise<void> {
    const response = await this.request.post('/api/v1/auth/login', { data: { username, password } });
    if (!response.ok()) throw new Error(`sign-in failed: ${response.status()} ${await response.text()}`);
  }

  async createAgent(): Promise<void> {
    await this.post('/api/v1/teams', { slug: this.team, name: 'Demo' });
    await this.post(`/api/v1/teams/${this.team}/agents`, {
      slug: this.agent,
      type: 'chat',
      description: 'Refund decisions under a fixed policy.',
    });
    await this.post(`/api/v1/teams/${this.team}/agents/${this.agent}/versions`, {
      model: this.model,
      prompt: {
        name: 'refund-decision',
        version: '1',
        system: 'Policy: full refund within 14 days and at most 500 API calls. Answer yes or no.',
        template: '{question}',
      },
      params: { temperature: 0, max_tokens: 8 },
    });
  }

  get ref(): string {
    return `${this.team}/${this.agent}@v1`;
  }

  private async post(path: string, data: unknown): Promise<void> {
    const state = await this.request.storageState();
    const csrf = state.cookies.find((cookie) => cookie.name === 'studio_csrf')?.value ?? '';
    const response = await this.request.post(path, { data, headers: { 'X-CSRF-Token': csrf } });
    if (!response.ok()) throw new Error(`POST ${path}: ${response.status()} ${await response.text()}`);
  }
}
