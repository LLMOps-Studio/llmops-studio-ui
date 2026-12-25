import { t } from '../i18n';

export interface CheckInfo {
  ask: string;
  needs: string;
  fails: string;
}

/** What each check of a suite asks, by its name in the suite file. */
export const CHECKS: Record<string, CheckInfo> = {
  json_valid: { ask: t('Can a program read the answer?'), needs: t('The answer alone.'), fails: t('Too many answers are not JSON.') },
  schema_valid: { ask: t('Are all the fields there?'), needs: t('The JSON schema of the suite.'), fails: t('A field is missing or has the wrong type too often.') },
  enum_valid: { ask: t('Is each value on the list?'), needs: t('The lists in the schema.'), fails: t('Too many values are not on the list.') },
  match: { ask: t('Is the answer the expected one?'), needs: t('The right answer in each row.'), fails: t('Too many answers are wrong.') },
  determinism: { ask: t('Is the answer the same when we ask again?'), needs: t('More than one answer for each row.'), fails: t('The version changes its mind too often.') },
  latency: { ask: t('How long do users wait?'), needs: t('The time of each answer.'), fails: t('The slow answers are slower than the limit.') },
  vs_baseline: { ask: t('Is it worse than the version that is live now?'), needs: t('The answers of the live version to the same rows.'), fails: t('It can be worse by more than the margin.') },
  security_recall: { ask: t('Does it find the real problems?'), needs: t('The known problems of each snippet.'), fails: t('It misses too many.') },
  finding_precision: { ask: t('Are its findings true?'), needs: t('The known problems of each snippet.'), fails: t('Too many false alarms.') },
  judge: { ask: t('Does another model call the answer good?'), needs: t('The question, the answer and the judge model.'), fails: t('The judge calls too many answers bad.') },
  service: { ask: t('Does your own program call the answer good?'), needs: t('The question, the answer and the expected answer.'), fails: t('Your service calls too many answers bad.') },
};
