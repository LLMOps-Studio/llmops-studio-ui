import { BookOpen, Workflow } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Mono, PageHeader } from '../components/ui';
import { Page } from '../layout/AppShell';
import { LabTabs } from '../layout/AreaTabs';
import { cn } from '../lib/utils';
import { useSelectedProject } from '../projects/ProjectContext';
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

/** The frame of every lab page: the labs as tabs, its API and its node (canvas: Labs). */
export function LabShell({ info, children }: { info: LabInfo; children: ReactNode }) {
  const project = useSelectedProject();
  return (
    <Page>
      <PageHeader
        crumb={`${project ?? t('All projects')} / ${t('Labs')}`}
        title={info.title}
        description={info.description}
        actions={
          <>
            {import.meta.env.VITE_DEMO !== '1' && <a href={info.api.docsUrl} target="_blank" rel="noreferrer" title={t('This lab also runs alone')} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.ghost)}>
              <BookOpen aria-hidden className="size-4" /> {t('API docs')} <Mono className="text-xs">LAB_ONLY={info.standalone}</Mono>
            </a>}
            <Link to={`/studio?add=${info.node}`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, BUTTON_VARIANTS.secondary)}>
              <Workflow aria-hidden className="size-4" /> {t('Open as Studio node')}
            </Link>
          </>
        }
      />
      <LabTabs lab={info.standalone} />
      {children}
    </Page>
  );
}
