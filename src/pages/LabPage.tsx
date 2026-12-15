import type { ComponentType } from 'react';
import { useParams } from 'react-router';
import { MemoryLab } from '../labs/MemoryLab';
import { PromptLab } from '../labs/PromptLab';
import { RagLab } from '../labs/RagLab';
import { ReviewLab } from '../labs/ReviewLab';
import { SchemaLab } from '../labs/SchemaLab';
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
  const Lab = LABS[lab];
  return Lab ? <Lab /> : <NotFoundPage />;
}
