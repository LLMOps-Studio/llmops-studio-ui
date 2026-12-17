import type { ComponentType } from 'react';
import { useParams } from 'react-router';
import { MemoryLab } from '../labs/MemoryLab';
import { PromptLab } from '../labs/PromptLab';
import { RagLab } from '../labs/RagLab';
import { ReviewLab } from '../labs/ReviewLab';
import { SchemaLab } from '../labs/SchemaLab';
import { EmptyState } from '../components/ui';
import { useInstalledLabs } from '../labs/installed';
import { Page } from '../layout/AppShell';
import { NotFoundPage } from './NotFoundPage';

const LABS: Record<string, ComponentType> = {
  rag: RagLab,
  prompt: PromptLab,
  schema: SchemaLab,
  memory: MemoryLab,
  review: ReviewLab,
};

export function LabPage() {
  const { lab = '' } = useParams();
  const installed = useInstalledLabs();
  const Lab = LABS[lab];
  if (!Lab) return <NotFoundPage />;
  if (!installed.isInstalled(lab)) {
    return (
      <Page>
        <EmptyState title={`The ${lab} lab does not run in this deployment.`}>
          Start it with <code>make up STACK="… {installed.profileOf(lab)}"</code> or choose it in <code>make configure</code>.
        </EmptyState>
      </Page>
    );
  }
  return <Lab />;
}
