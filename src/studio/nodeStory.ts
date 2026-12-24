import { t } from '../i18n';

/** What goes in and what comes out of each node type, in two or three words. */
const STORIES: Record<string, [goesIn: string, comesOut: string]> = {
  dataset_loader: [t('a file'), t('rows')],
  model_ref: [t('a name'), t('the model')],
  prompt_template: [t('your text'), t('the prompt')],
  generate: [t('rows + model + prompt'), t('an answer for each row')],
  retrieve: [t('questions'), t('questions with passages')],
  code_review_set: [t('code snippets'), t('findings')],
  match_scorer: [t('answers'), t('right or wrong')],
  schema_check: [t('answers'), t('fits the schema?')],
  determinism_check: [t('answers, asked twice'), t('the same?')],
  latency_profile: [t('answers'), t('how slow')],
  faithfulness: [t('answers + passages'), t('supported?')],
  findings_scorer: [t('findings'), t('found the real ones?')],
  compare_paired: [t('old and new scores'), t('not worse?')],
  gate: [t('all checks'), 'PASS / FAIL'],
  report: [t('the verdict'), t('a page to share')],
  rag_benchmark: [t('a document + settings'), t('the best setting')],
  prompt_evaluate: [t('prompt versions'), t('a ranking')],
  prompt_run: [t('one prompt, many times'), t('is it stable?')],
  schema_extract: [t('a text'), t('its fields as JSON')],
  schema_probe: [t('an empty text'), t('invented fields?')],
  memory_chat: [t('a message'), t('an answer that remembers')],
  memory_consistency: [t('facts, then questions'), t('what it recalls')],
  code_review: [t('a piece of code'), t('its problems')],
};

export function nodeStory(type: string): [string, string] | null {
  return STORIES[type] ?? null;
}
