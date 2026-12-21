import { GitCompareArrows, Workflow } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useRuns, useSavedWorkflows } from '../api/queries';
import { Button, Card, EmptyState, ErrorState, Mono, PageHeader, SelectField, Spinner, Table, Td, Th } from '../components/ui';
import { useAccess } from '../auth/session';
import { Page } from '../layout/AppShell';
import { formatAgo, formatSeconds } from '../lib/format';
import { cn } from '../lib/utils';
import { QueuePlace } from '../runs/QueuePlace';
import { RunQueueCard } from '../runs/RunQueueCard';

const STATUS = { succeeded: 'text-pass', failed: 'text-fail', running: 'text-run', queued: 'text-ink-muted' } as const;

export function RunsPage() {
  const [params, setParams] = useSearchParams();
  const workflowId = params.get('workflow') ? Number(params.get('workflow')) : null;
  const runs = useRuns(workflowId);
  const workflows = useSavedWorkflows();
  const [chosen, setChosen] = useState<string[]>([]);
  const navigate = useNavigate();
  const canVersion = useAccess()?.can('version.create') ?? false;

  const toggle = (id: string) => setChosen((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-2)));

  return (
    <Page>
      <PageHeader
        title="Runs"
        description="Workflow runs from Studio and gates, newest first. Choose two runs to compare their settings and results."
        actions={
          <Button variant="primary" disabled={chosen.length !== 2} onClick={() => navigate(`/runs/compare?a=${chosen[0]}&b=${chosen[1]}`)}>
            <GitCompareArrows aria-hidden className="size-4" /> Compare
          </Button>
        }
      />
      <RunQueueCard />
      <div className="mb-4 max-w-xs">
        <SelectField
          label="Workflow"
          value={workflowId ?? ''}
          onChange={(event) => {
            setChosen([]);
            setParams(event.target.value ? { workflow: event.target.value } : {});
          }}
        >
          <option value="">All runs</option>
          {(workflows.data ?? []).map((workflow) => (
            <option key={workflow.id} value={workflow.id}>
              {workflow.name}
            </option>
          ))}
        </SelectField>
      </div>
      {runs.error ? (
        <ErrorState error={runs.error} />
      ) : runs.isPending ? (
        <Spinner />
      ) : runs.data.length === 0 ? (
        <Card>
          <EmptyState title="No runs yet.">Run a workflow in Studio. Save it first to see its runs here by workflow.</EmptyState>
        </Card>
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>
                  <span className="sr-only">Choose</span>
                </Th>
                <Th>Run</Th>
                <Th>Workflow</Th>
                <Th>Status</Th>
                <Th>Duration</Th>
                <Th>Started</Th>
                <Th>
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {runs.data.map((run) => (
                <tr key={run.id} className={cn('hover:bg-raised/50', chosen.includes(run.id) && 'bg-raised')}>
                  <Td>
                    <input type="checkbox" aria-label={`Choose run ${run.id.slice(0, 8)}`} checked={chosen.includes(run.id)} onChange={() => toggle(run.id)} />
                  </Td>
                  <Td>
                    <Link to={`/studio?run=${run.id}`} className="text-ink hover:text-primary-300">
                      <Mono>{run.id.slice(0, 8)}</Mono>
                    </Link>
                  </Td>
                  <Td>
                    <Mono>{run.workflow_version ?? run.workflow_name}</Mono>
                    {!run.workflow_version && <span className="ml-2 text-xs text-ink-muted">not saved</span>}
                  </Td>
                  <Td className={STATUS[run.status]}>
                    {run.status} {run.status === 'queued' && <QueuePlace runId={run.id} />}
                  </Td>
                  <Td>{run.finished_at ? formatSeconds((Date.parse(run.finished_at) - Date.parse(run.created_at)) / 1000) : '—'}</Td>
                  <Td>{formatAgo(run.created_at)}</Td>
                  <Td>
                    <div className="flex items-center justify-end gap-3 whitespace-nowrap">
                      {canVersion && run.status === 'succeeded' && (
                        <Link to={`/runs/${run.id}/version`} className="text-xs text-primary-300 hover:text-primary-200">
                          Create version
                        </Link>
                      )}
                      <Link
                        to={`/studio?run=${run.id}`}
                        aria-label={`Open run ${run.id.slice(0, 8)} in Studio`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong px-2.5 text-xs text-ink-soft hover:border-primary-400 hover:text-primary-300"
                      >
                        <Workflow aria-hidden className="size-3.5" /> Open in Studio
                      </Link>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </Page>
  );
}
