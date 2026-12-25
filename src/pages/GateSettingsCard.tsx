import { Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAsset, useAssets, useGateSettings, useSaveGateSettings, useSuite, useSuites } from '../api/queries';
import type { Agent, GateSettingsView } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, ErrorState, Mono, SelectField, Spinner, TextField, useToast } from '../components/ui';
import { t } from '../i18n';

const RATES = ['json_valid', 'schema_valid', 'enum_valid', 'match', 'determinism', 'security_recall', 'finding_precision'] as const;

/**
 * The agent's suite, its dataset and stricter thresholds. A lead sets
 * them; the server refuses a value that loosens the suite.
 */
export function GateSettingsCard({ agent }: { agent: Agent }) {
  const view = useGateSettings(agent.project, agent.slug);
  if (view.isPending) return <Spinner />;
  // A 404 means the suite named like the agent type does not exist yet.
  return <GateSettingsForm key={view.dataUpdatedAt} agent={agent} view={view.data} />;
}

function GateSettingsForm({ agent, view }: { agent: Agent; view: GateSettingsView | undefined }) {
  const toast = useToast();
  const canEdit = useAccess()?.canIn('agent.update', agent.team, agent.project) ?? false;
  const suites = useSuites(agent.project);
  const save = useSaveGateSettings(agent.project, agent.slug);
  const settings = view?.settings;
  const [suite, setSuite] = useState(settings?.suite || view?.suite.split('@')[0] || '');
  const [versionId, setVersionId] = useState<number | null>(settings?.dataset_version_id ?? null);
  const [assetId, setAssetId] = useState<number | null>(null);
  // A dataset by name: each gate reads its official version, else its latest.
  const [follow, setFollow] = useState<string | null>(settings?.dataset ?? null);
  const [rates, setRates] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(settings?.rates ?? {}).map(([name, value]) => [name, String(value)])),
  );
  const [p95, setP95] = useState(settings?.p95_max_s ? String(settings.p95_max_s) : '');
  const [margin, setMargin] = useState(settings?.margin != null ? String(settings.margin) : '');
  const suiteMargin = view?.suite_margin ?? null;
  const detail = useSuite(suite || null, agent.project);
  // Only a dataset of the agent's project: the server refuses another.
  const datasets = useAssets('dataset', agent.project);
  const asset = useAsset(assetId);
  const checks = detail.data?.suite.checks;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const chosen = Object.fromEntries(
      Object.entries(rates)
        .filter(([, value]) => value.trim() !== '')
        .map(([name, value]) => [name, Number(value)]),
    );
    save.mutate(
      {
        ...settings,
        suite,
        dataset_version_id: follow ? null : versionId,
        dataset: follow,
        rates: chosen,
        p95_max_s: p95.trim() ? Number(p95) : null,
        margin: margin.trim() ? Number(margin) : null,
      },
      {
        onSuccess: () => toast(t('Gate settings saved. The next gate uses them.'), 'success'),
      },
    );
  };

  return (
    <Card>
      <CardHeader
        title={t('Gate settings')}
        actions={
          view && (
            <span className="text-xs text-ink-muted">
              dataset: <Mono>{view.dataset}</Mono>
            </span>
          )
        }
      />
      <form onSubmit={submit} className="space-y-4 p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label={t('Agent suite')} value={suite} disabled={!canEdit} onChange={(event) => (setSuite(event.target.value), setRates({}), setP95(''), setMargin(''))}>
            <option value="">{t('(choose a suite)')}</option>
            {(suites.data ?? []).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={t('Dataset')}
            value={assetId ?? (versionId || follow ? 'keep' : 'none')}
            disabled={!canEdit}
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'keep') return;
              setAssetId(value === 'none' ? null : Number(value));
              setVersionId(null);
              setFollow(null);
            }}
            hint={view?.required_fields.length ? t('Needs the fields {0}.', view.required_fields.join(', ')) : undefined}
          >
            {(versionId !== null || follow !== null) && assetId === null && <option value="keep">{view?.dataset} {t('(current)')}</option>}
            <option value="none">{t('(the suite&apos;s own file)')}</option>
            {(datasets.data ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </SelectField>
          {asset.data && (
            <SelectField
              label={t('Dataset version')}
              value={follow ? 'follow' : (versionId ?? '')}
              disabled={!canEdit}
              onChange={(event) => {
                const value = event.target.value;
                setFollow(value === 'follow' ? asset.data!.name : null);
                setVersionId(value === 'follow' ? null : Number(value) || null);
              }}
              hint={t('The official version follows a new golden set; the nightly check sees the change.')}
            >
              <option value="">{t('(choose a version)')}</option>
              <option value="follow">{t('Official, else latest')}</option>
              {asset.data.history.map((version) => (
                <option key={version.id} value={version.id}>
                  v{version.number} · {version.rows} {t('rows')}
                  {version.note ? ` · ${version.note}` : ''}
                </option>
              ))}
            </SelectField>
          )}
        </div>
        {checks && (
          <div className="grid gap-4 sm:grid-cols-3">
            {RATES.filter((name) => checks[name]).map((name) => (
              <TextField
                key={name}
                label={t('{0} · min lower bound', name)}
                type="number"
                step="0.01"
                min={checks[name]!.min_ci_lower}
                max={1}
                disabled={!canEdit}
                placeholder={String(checks[name]!.min_ci_lower)}
                value={rates[name] ?? ''}
                onChange={(event) =>
                  setRates((current) => ({
                    ...current,
                    [name]: event.target.value,
                  }))
                }
                hint={t('Suite: {0}. Only higher is allowed.', checks[name]!.min_ci_lower)}
              />
            ))}
            {checks.latency && (
              <TextField
                label={t('p95 latency · max s')}
                type="number"
                step="0.1"
                min={0.1}
                max={checks.latency.p95_max_s}
                disabled={!canEdit}
                placeholder={String(checks.latency.p95_max_s)}
                value={p95}
                onChange={(event) => setP95(event.target.value)}
                hint={t('Suite: {0} s. Only lower is allowed.', checks.latency.p95_max_s)}
              />
            )}
            {suiteMargin !== null && (
              <TextField
                label={t('Margin vs production · max drop')}
                type="number"
                step="0.01"
                min={0}
                max={suiteMargin}
                disabled={!canEdit}
                placeholder={String(suiteMargin)}
                value={margin}
                onChange={(event) => setMargin(event.target.value)}
                hint={t('Suite: {0}. Only lower is allowed.', suiteMargin)}
              />
            )}
          </div>
        )}
        {save.error && <ErrorState error={save.error} />}
        {canEdit ? (
          <Button type="submit" busy={save.isPending} disabled={!suite || (assetId !== null && versionId === null && follow === null)}>
            <Save aria-hidden className="size-4" /> {t('Save gate settings')}
          </Button>
        ) : (
          <p className="text-xs text-ink-muted">{t('A lead of the team changes these settings.')}</p>
        )}
      </form>
    </Card>
  );
}
