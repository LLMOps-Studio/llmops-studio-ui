import { useMemo } from 'react';
import { useAssets, useDatasets, useModels, usePrompts, useSuite, useSuites } from '../api/queries';
import { SavedValues } from './SavedValues';

/** What the project has for the empty nodes; the suite gives the limits. */
export function useSavedValues(suiteName: string, project?: string): SavedValues {
  const assets = useAssets('dataset', project).data;
  const builtIn = useDatasets().data;
  const models = useModels(project).data;
  const prompts = usePrompts(project).data;
  const suites = useSuites().data;
  const suite = useSuite(suites?.includes(suiteName) ? suiteName : null).data?.suite;
  return useMemo(() => new SavedValues(assets ?? [], builtIn ?? [], models, prompts ?? [], suite), [assets, builtIn, models, prompts, suite]);
}
