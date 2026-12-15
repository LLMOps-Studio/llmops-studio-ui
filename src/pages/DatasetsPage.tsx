import { useSearchParams } from 'react-router';
import { useDatasetSample, useDatasets } from '../api/queries';
import { Card, CardHeader, EmptyState, ErrorState, Mono, PageHeader, Spinner, Table, Td, Th } from '../components/ui';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';

export function DatasetsPage() {
  const [params, setParams] = useSearchParams();
  const datasets = useDatasets();
  const selected = params.get('path') ?? datasets.data?.[0]?.path ?? null;
  const sample = useDatasetSample(selected);

  return (
    <Page>
      <PageHeader
        title="Datasets"
        description="The golden sets of the gate suites. They are files in the studio repository; the content hash goes into every gate report, so a changed file makes earlier results stale."
      />
      {datasets.error ? (
        <ErrorState error={datasets.error} />
      ) : datasets.isPending ? (
        <Spinner />
      ) : datasets.data.length === 0 ? (
        <Card>
          <EmptyState title="No datasets.">Add a JSONL file under the datasets folder of studio-core and name it in a suite.</EmptyState>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader title="Datasets" />
            <Table>
              <thead>
                <tr>
                  <Th>Dataset</Th>
                  <Th>Items</Th>
                  <Th>Fields</Th>
                  <Th>Expected field</Th>
                  <Th>Content hash</Th>
                  <Th>Used by</Th>
                </tr>
              </thead>
              <tbody>
                {datasets.data.map((dataset) => (
                  <tr
                    key={dataset.path}
                    onClick={() => setParams({ path: dataset.path })}
                    aria-selected={dataset.path === selected}
                    className={cn('cursor-pointer hover:bg-raised/50', dataset.path === selected && 'bg-raised')}
                  >
                    <Td>
                      <Mono>{dataset.path}</Mono>
                    </Td>
                    <Td>{dataset.items}</Td>
                    <Td>
                      <Mono className="text-xs">{dataset.fields.join(', ')}</Mono>
                    </Td>
                    <Td>{dataset.expected_field ? <Mono>{dataset.expected_field}</Mono> : '—'}</Td>
                    <Td>
                      <Mono className="text-xs" title={dataset.sha256}>
                        sha {dataset.sha256.slice(0, 8)}…
                      </Mono>
                    </Td>
                    <Td>{dataset.suites.length ? dataset.suites.join(', ') : <span className="text-ink-muted">no suite</span>}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
          {selected && (
            <Card>
              <CardHeader title={`${selected} · sample`} actions={sample.data && <span className="text-xs text-ink-muted">first {sample.data.rows.length} of {sample.data.total}</span>} />
              {sample.error ? (
                <div className="p-4">
                  <ErrorState error={sample.error} />
                </div>
              ) : !sample.data ? (
                <Spinner />
              ) : (
                <pre className="max-h-96 overflow-auto p-4 font-mono text-xs leading-relaxed text-ink-soft">
                  {sample.data.rows.map((row) => JSON.stringify(row)).join('\n')}
                </pre>
              )}
            </Card>
          )}
          <p className="text-xs text-ink-muted">
            Uploads come with the file quarantine of a later release: an uploaded file is untrusted until a scan in an isolated machine passes.
          </p>
        </div>
      )}
    </Page>
  );
}
