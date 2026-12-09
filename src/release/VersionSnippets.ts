import type { Version } from '../api/types';

/**
 * Text forms of an approved version: the spec as YAML and JSON, and calls to
 * the gateway's OpenAI compatible API with the model and prompt of the version.
 */
export class VersionSnippets {
  static readonly GATEWAY = 'http://localhost:8080/v1';

  constructor(private readonly version: Version) {}

  get fileName(): string {
    return this.version.ref.replace('/', '_').replace('@', '_');
  }

  json(): string {
    return `${JSON.stringify({ ref: this.version.ref, content_hash: this.version.content_hash, spec: this.version.spec }, null, 2)}\n`;
  }

  yaml(): string {
    const lines = [`ref: ${VersionSnippets.scalar(this.version.ref)}`, `content_hash: ${this.version.content_hash}`, 'spec:'];
    VersionSnippets.yamlLines(this.version.spec, 1, lines);
    return `${lines.join('\n')}\n`;
  }

  python(): string {
    const { spec } = this.version;
    const messages = [
      ...(spec.prompt.system ? [`        {"role": "system", "content": ${JSON.stringify(spec.prompt.system)}},`] : []),
      `        {"role": "user", "content": TEMPLATE.format(**fields)},`,
    ];
    return [
      `# ${this.version.ref} · content hash ${this.version.content_hash.slice(0, 12)}`,
      'from openai import OpenAI',
      '',
      `client = OpenAI(base_url="${VersionSnippets.GATEWAY}", api_key="<your gateway key>")`,
      `TEMPLATE = ${JSON.stringify(spec.prompt.template)}`,
      '',
      '',
      'def answer(**fields):',
      '    response = client.chat.completions.create(',
      `        model=${JSON.stringify(spec.model)},`,
      ...VersionSnippets.params(spec.params ?? {}).map((line) => `        ${line},`),
      '        messages=[',
      ...messages.map((line) => `    ${line}`),
      '        ],',
      '    )',
      '    return response.choices[0].message.content',
      '',
    ].join('\n');
  }

  curl(): string {
    const { spec } = this.version;
    const body = {
      model: spec.model,
      ...(spec.params ?? {}),
      messages: [...(spec.prompt.system ? [{ role: 'system', content: spec.prompt.system }] : []), { role: 'user', content: spec.prompt.template }],
    };
    return [
      `# ${this.version.ref}: replace the {placeholders} of the user message.`,
      `curl ${VersionSnippets.GATEWAY}/chat/completions \\`,
      '  -H "Authorization: Bearer $GATEWAY_KEY" \\',
      "  -H 'Content-Type: application/json' \\",
      `  -d '${JSON.stringify(body, null, 2).replaceAll("'", "'\\''")}'`,
      '',
    ].join('\n');
  }

  private static params(params: Record<string, unknown>): string[] {
    return Object.entries(params).map(
      ([key, value]) => `${key}=${value === null ? 'None' : typeof value === 'boolean' ? (value ? 'True' : 'False') : JSON.stringify(value)}`,
    );
  }

  private static scalar(value: unknown): string {
    if (value === null || value === undefined) return 'null';
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    return JSON.stringify(String(value));
  }

  private static yamlLines(value: unknown, depth: number, lines: string[]): void {
    const pad = '  '.repeat(depth);
    if (Array.isArray(value)) {
      if (!value.length) lines[lines.length - 1] += ' []';
      for (const item of value) lines.push(`${pad}- ${JSON.stringify(item)}`);
      return;
    }
    const entries = Object.entries(value as Record<string, unknown>);
    if (!entries.length) {
      lines[lines.length - 1] += ' {}';
      return;
    }
    for (const [key, item] of entries) {
      if (item !== null && typeof item === 'object') {
        lines.push(`${pad}${key}:`);
        VersionSnippets.yamlLines(item, depth + 1, lines);
      } else {
        lines.push(`${pad}${key}: ${VersionSnippets.scalar(item)}`);
      }
    }
  }
}
