import { Copy, Download } from 'lucide-react';
import { useState } from 'react';
import type { Version } from '../api/types';
import { Button, Card, CardHeader, useToast } from '../components/ui';
import { cn } from '../lib/utils';
import { VersionSnippets } from '../release/VersionSnippets';
import { t } from '../i18n';

type Tab = 'python' | 'curl' | 'yaml' | 'json';

/** Export of a candidate or production version: files and code to call it. */
export function VersionExport({ version }: { version: Version }) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('python');
  const snippets = new VersionSnippets(version);
  const text = { python: snippets.python(), curl: snippets.curl(), yaml: snippets.yaml(), json: snippets.json() }[tab];

  const download = (kind: 'yaml' | 'json') => {
    const content = kind === 'yaml' ? snippets.yaml() : snippets.json();
    const url = URL.createObjectURL(new Blob([content], { type: kind === 'yaml' ? 'application/yaml' : 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${snippets.fileName}.${kind}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader
        title={t('Export {0}', version.ref)}
        actions={
          <div className="flex gap-2">
            <Button size="sm" onClick={() => download('yaml')}>
              <Download aria-hidden className="size-4" /> {t('YAML')}
            </Button>
            <Button size="sm" onClick={() => download('json')}>
              <Download aria-hidden className="size-4" /> {t('JSON')}
            </Button>
          </div>
        }
      />
      <div className="space-y-3 p-4">
        <div role="tablist" aria-label={t('Export format')} className="flex gap-1">
          {(['python', 'curl', 'yaml', 'json'] as Tab[]).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={tab === item}
              onClick={() => setTab(item)}
              className={cn('rounded-md px-3 py-1 text-xs', tab === item ? 'bg-raised text-ink' : 'text-ink-muted hover:text-ink')}
            >
              {item === 'python' ? t('Python') : item === 'curl' ? t('curl') : item.toUpperCase()}
            </button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            onClick={() => void navigator.clipboard.writeText(text).then(() => toast(t('Copied.'), 'success'))}
          >
            <Copy aria-hidden className="size-4" /> {t('Copy')}
          </Button>
        </div>
        <pre aria-label={t('Export text')} className="max-h-80 overflow-auto rounded-lg bg-canvas p-3 font-mono text-xs text-ink-soft">
          {text}
        </pre>
        <p className="text-xs text-ink-muted">{t('The code calls the gateway with the model and prompt of this version. The gateway key is your own.')}</p>
      </div>
    </Card>
  );
}
