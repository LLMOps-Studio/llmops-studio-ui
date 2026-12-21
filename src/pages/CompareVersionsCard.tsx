import { GitCompareArrows } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useVersionGates } from '../api/queries';
import type { Agent, GateRun, Version } from '../api/types';
import { Button, Card, CardHeader, SelectField } from '../components/ui';
import { t } from '../i18n';

/** The newest finished gate of A and of B that ran the same suite. */
export function latestPair(a: GateRun[], b: GateRun[]): [GateRun, GateRun] | null {
  const done = (gates: GateRun[]) => gates.filter((gate) => gate.verdict !== null).sort((x, y) => y.created_at.localeCompare(x.created_at));
  for (const gate of done(a)) {
    const match = done(b).find((other) => other.suite === gate.suite);
    if (match) return [gate, match];
  }
  return null;
}

/** Two versions of an agent: opens the comparison of their last gates. */
export function CompareVersionsCard({ agent, versions }: { agent: Agent; versions: Version[] }) {
  const navigate = useNavigate();
  const [a, setA] = useState(versions[1]?.number ?? 0);
  const [b, setB] = useState(versions[0]?.number ?? 0);
  const gatesA = useVersionGates(agent.project, agent.slug, a);
  const gatesB = useVersionGates(agent.project, agent.slug, b);
  const pair = gatesA.data && gatesB.data ? latestPair(gatesA.data, gatesB.data) : null;

  const select = (label: string, value: number, onChange: (number: number) => void) => (
    <div className="w-40">
      <SelectField label={label} value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {versions.map((version) => (
          <option key={version.number} value={version.number}>
            v{version.number} ({t(version.stage)})
          </option>
        ))}
      </SelectField>
    </div>
  );

  return (
    <Card>
      <CardHeader title={t('Compare versions')} />
      <div className="flex flex-wrap items-end gap-3 p-4">
        {select('Version A', a, setA)}
        {select('Version B', b, setB)}
        <Button variant="primary" disabled={!pair || a === b} onClick={() => pair && navigate(`/gates/compare?a=${pair[0].id}&b=${pair[1].id}`)}>
          <GitCompareArrows aria-hidden className="size-4" /> {t('Compare versions')}
        </Button>
        <p className="text-xs text-ink-muted">
          {a === b
            ? t('Choose two different versions.')
            : pair
              ? t('Gate #{0} and gate #{1}, suite {2}.', pair[0].id, pair[1].id, pair[0].suite)
              : gatesA.isPending || gatesB.isPending
                ? t('Loading the gates…')
                : t('The two versions need a finished gate of the same suite.')}
        </p>
      </div>
    </Card>
  );
}
