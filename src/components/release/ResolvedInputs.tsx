import type { GateRun } from '../../api/types';
import { Card, CardHeader, Mono, Table, Td, Term, Th } from '../ui';
import { t } from '../../i18n';

type Resolved = NonNullable<GateRun['resolved']>;
type Model = Resolved['candidate'];

function short(value: string | null | undefined, length = 12): string {
  if (!value) return '—';
  return value.startsWith('sha256:') ? `sha256:${value.slice(7, 7 + length)}` : value.slice(0, length);
}

/** What the model names, the dataset and the corpus were when the gate ran. */
export function ResolvedInputs({ resolved }: { resolved: Resolved }) {
  const models: [string, Model][] = [['Candidate', resolved.candidate]];
  if (resolved.baseline) models.push(['Baseline', resolved.baseline]);
  if (resolved.judge) models.push(['Judge', resolved.judge]);
  return (
    <Card>
      <CardHeader
        title={t('Resolved inputs')}
        actions={<p className="text-xs text-ink-muted">{t('A gate reuses an earlier result only when all of these are the same.')}</p>}
      />
      <Table>
        <thead>
          <tr>
            <Th>{t('Role')}</Th>
            <Th>{t('Model')}</Th>
            <Th>{t('Provider')}</Th>
            <Th>{t('Upstream model')}</Th>
            <Th>
              <Term name="digest">{t('Digest')}</Term>
            </Th>
          </tr>
        </thead>
        <tbody>
          {models.map(([role, model]) => (
            <tr key={role}>
              <Td className="text-ink-muted">{role}</Td>
              <Td>
                <Mono>{model.name}</Mono>
              </Td>
              <Td>{model.provider ?? '—'}</Td>
              <Td>
                <Mono>{model.upstream ?? '—'}</Mono>
              </Td>
              <Td title={model.digest ?? undefined}>
                <Mono>{short(model.digest)}</Mono>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="border-t border-line px-4 py-2 text-xs text-ink-muted">
        {t('Dataset')} <Mono>{short(resolved.dataset_sha256)}</Mono>
        {resolved.corpus_sha256 && (
          <>
            {' '}
            {t('· corpus')} <Mono>{short(resolved.corpus_sha256)}</Mono>
          </>
        )}
        {resolved.prompt_ref && <> {t('· saved prompt version #')}{resolved.prompt_ref}</>}
      </p>
    </Card>
  );
}
