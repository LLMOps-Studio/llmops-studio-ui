import { BookOpen, ExternalLink, Workflow } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Mono } from '../components/ui';
import { Page } from '../layout/AppShell';
import type { LabApi } from './labApi';
import { t } from '../i18n';

export interface LabInfo {
  title: string;
  description: string;
  /** The Studio node type that runs this lab in a workflow. */
  node: string;
  /** The value of LAB_ONLY that starts this lab alone. */
  standalone: string;
  api: LabApi;
}

/** The frame of every lab page: what it is, how to run it alone, its API. */
export function LabShell({ info, children }: { info: LabInfo; children: ReactNode }) {
  return (
    <Page>
      <nav aria-label={t('Breadcrumb')} className="mb-2 text-xs text-ink-muted">
        <Link to="/fleet" className="hover:text-ink">
          {t('Fleet')}
        </Link>{' '}
        {t('/ Labs /')} <span className="text-ink-soft">{info.title}</span>
      </nav>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{info.title}</h1>
          <p className="mt-1 text-sm text-ink-muted">{info.description}</p>
          <p className="mt-2 flex flex-wrap gap-2 text-xs text-ink-muted">
            <span className="rounded-md border border-line px-2 py-0.5">
              node: <Mono>{info.node}</Mono>
            </span>
            <span className="rounded-md border border-line px-2 py-0.5">
              standalone: <Mono>LAB_ONLY={info.standalone}</Mono>
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={info.api.docsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm text-ink hover:bg-raised"
          >
            <BookOpen aria-hidden className="size-4" /> {t('API docs')} <ExternalLink aria-hidden className="size-3" />
          </a>
          <Link
            to={`/studio?add=${info.node}`}
            className="inline-flex h-8 items-center gap-2 rounded-lg bg-primary-600 px-3 text-sm font-medium text-on-primary hover:bg-primary-400"
          >
            <Workflow aria-hidden className="size-4" /> {t('Open as Studio node')}
          </Link>
        </div>
      </header>
      <div className="space-y-6">{children}</div>
    </Page>
  );
}
