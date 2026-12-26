import { TokensLeft } from '../projects/TokensLeft';
import { Play } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useGateSettings, useStartGate, useSuites } from '../api/queries';
import type { Agent, Version } from '../api/types';
import { Button, Card, SelectField, useToast } from '../components/ui';
import { t } from '../i18n';

/** Starts a gate of a version: the suite and the version to compare with. */
export function RunGateForm({ agent, version, production, versions }: { agent: Agent; version: Version; production: Version | undefined; versions: Version[] }) {
  const toast = useToast();
  const navigate = useNavigate();
  const suites = useSuites();
  const start = useStartGate();
  const settings = useGateSettings(agent.project, agent.slug);
  const own = settings.data?.suite.split('@')[0];
  const [suite, setSuite] = useState('');
  // "production", a version number as text, or "none".
  const [baseline, setBaseline] = useState('production');
  const chosen = suite || own || (suites.data?.includes(agent.type) ? agent.type : suites.data?.[0]) || '';
  const run = () =>
    start.mutate(
      {
        project: agent.project,
        agent: agent.slug,
        number: version.number,
        suite: chosen,
        baseline: baseline === 'none' ? null : baseline === 'production' ? 'production' : Number(baseline),
      },
      {
        onSuccess: (gate) => navigate(`/gates/${gate.id}`),
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <Card id="run-gate" className="flex scroll-mt-24 flex-wrap items-end gap-3 p-5">
      <div className="w-56">
        <SelectField label={t('Suite')} value={chosen} onChange={(event) => setSuite(event.target.value)}>
          {(suites.data ?? []).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="w-56">
        <SelectField label={t('Baseline')} value={baseline} onChange={(event) => setBaseline(event.target.value)}>
          <option value="production">{t('Production version')}</option>
          {versions
            .filter((item) => item.number !== version.number)
            .map((item) => (
              <option key={item.number} value={item.number}>
                v{item.number} ({item.stage})
              </option>
            ))}
          <option value="none">{t('None: thresholds only')}</option>
        </SelectField>
      </div>
      <Button variant="primary" onClick={run} busy={start.isPending} disabled={!chosen}>
        <Play aria-hidden className="size-4" /> {t('Run gate')}
      </Button>
      <TokensLeft project={agent.project} />
      {settings.data && !settings.data.dataset.includes('@') && (
        <p className="w-full text-[13px] text-warn">
          {t('It asks the sample questions of the suite, not questions of this agent.')}{' '}
          <Link to="?tab=datasets" className="text-link hover:underline">
            {t('Give it its own questions')}
          </Link>
        </p>
      )}
      <p className="text-xs text-ink-muted">
        {chosen === own && settings.data ? t("Dataset {0} and the agent's gate settings. ", settings.data.dataset) : ''}
        {baseline === 'none'
          ? t('The gate checks thresholds only.')
          : baseline !== 'production'
            ? t('Compares with v{0}.', baseline)
            : production && production.number !== version.number
              ? t('Compares with production v{0}.', production.number)
              : t('No other production version: the gate checks thresholds only.')}
      </p>
    </Card>
  );
}
