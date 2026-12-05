import type { ComponentType } from 'react';
import { useParams } from 'react-router';
import { BatchEvalLab } from '../components/labs/BatchEvalLab';
import { MemoryLab } from '../components/labs/MemoryLab';
import { PromptOpsLab } from '../components/labs/PromptOpsLab';
import { RAGBenchmarkLab } from '../components/labs/RAGBenchmarkLab';
import { ReviewLab } from '../components/labs/ReviewLab';
import { SchemaLab } from '../components/labs/SchemaLab';
import { Page } from '../layout/AppShell';
import { NotFoundPage } from './NotFoundPage';

/** The lab tabs as they are; they move to the shared lab frame later. */
const LABS: Record<string, ComponentType> = {
  rag: RAGBenchmarkLab,
  prompt: PromptOpsLab,
  schema: SchemaLab,
  memory: MemoryLab,
  review: ReviewLab,
  batch: BatchEvalLab,
};

export function LabPage() {
  const { lab = '' } = useParams();
  const Lab = LABS[lab];
  if (!Lab) return <NotFoundPage />;
  return (
    <Page>
      <Lab />
    </Page>
  );
}
