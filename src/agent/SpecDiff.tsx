import { ModelName } from './ModelPlace';
import type { Version } from '../api/types';
import { Mono, Table, Td, Th } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';

/** The parts of a spec, by the names that the user sees. */
export function specParts(): [string, (spec: Version['spec']) => string][] {
  return [
    [t('Model'), (spec) => spec.model],
    [t('Prompt'), (spec) => `${spec.prompt.name}@${spec.prompt.version ?? '1'}`],
    [t('Template'), (spec) => spec.prompt.template],
    [t('Params'), (spec) => JSON.stringify(spec.params ?? {})],
    [t('Tools'), (spec) => (spec.tools?.length ? t('{0} tools', spec.tools.length) : t('none'))],
    [t('Saved prompt'), (spec) => (spec.prompt_ref ? t('prompt version #{0}', spec.prompt_ref) : t('none'))],
    [
      t('Retrieval'),
      (spec) => (spec.rag ? t('chunk {0} / overlap {1} · top {2} · {3}', spec.rag.chunk_size, spec.rag.chunk_overlap, spec.rag.top_k, spec.rag.embedder) : t('none')),
    ],
    [t('Corpus'), (spec) => (spec.corpus_ref ? t('sha {0}', spec.corpus_ref.slice(0, 12)) : t('none'))],
    [t('Judge'), (spec) => spec.judge ?? t('none')],
  ];
}

/** The spec of a version next to the production spec. */
export function SpecDiff({ version, production }: { version: Version; production: Version | undefined }) {
  const compare = production && production.number !== version.number ? production : undefined;
  const rows = specParts();
  // A part that neither version has says nothing.
  const used = rows.filter(([, read]) => read(version.spec) !== t('none') || (compare !== undefined && read(compare.spec) !== t('none')));
  return (
    <Table pills>
      <thead>
        <tr>
          <Th>{t('Part')}</Th>
          {compare && <Th>v{compare.number} {t('(production)')}</Th>}
          <Th>v{version.number}</Th>
        </tr>
      </thead>
      <tbody>
        {used.map(([label, read]) => {
          const value = read(version.spec);
          const changed = compare !== undefined && read(compare.spec) !== value;
          return (
            <tr key={label}>
              <Td className="text-ink-muted">{label}</Td>
              {compare && (
                <Td>
                  {label === t('Model') ? <ModelName name={compare.spec.model} /> : <Mono className="line-clamp-2 break-all">{read(compare.spec)}</Mono>}
                </Td>
              )}
              <Td>
                {label === t('Model') ? <ModelName name={value} className={cn(changed && 'text-link')} /> : <Mono className={cn('line-clamp-2 break-all', changed && 'text-link')}>{value}</Mono>}
                {changed && <span className="sr-only"> {t('changed')}</span>}
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
