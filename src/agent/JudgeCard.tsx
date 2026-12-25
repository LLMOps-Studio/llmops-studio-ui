import { Link } from 'react-router';
import { useGateSettings, useSaveGateSettings } from '../api/queries';
import { useCheckServices } from '../api/suites';
import type { Agent, GateSettings } from '../api/types';
import { useAccess } from '../auth/session';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS, Button, Card, CardHeader, SelectField, StateChip, useToast } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';

export const LOW_ENDS = [0.6, 0.7, 0.8, 0.9];

/** Checks that read free text: a judge model and an own service (canvas: Judge). */
export function ExtraChecks({ agent }: { agent: Agent }) {
  const view = useGateSettings(agent.project, agent.slug).data;
  const services = useCheckServices(agent.project).data ?? [];
  const save = useSaveGateSettings(agent.project, agent.slug);
  const canEdit = useAccess()?.canIn('agent.update', agent.team, agent.project) ?? false;
  const toast = useToast();
  if (!view) return null;
  const { settings } = view;
  const judge = settings.judge ?? view.suite_judge;
  const service = settings.service ?? view.suite_service;
  const put = (change: Partial<GateSettings>) =>
    save.mutate({ ...settings, ...change }, { onSuccess: () => toast(t('Gate settings saved. The next gate uses them.'), 'success'), onError: (error) => toast(error.message, 'error') });
  return (
    <Card>
      <CardHeader title={t('Checks of free text')} note={t('the other checks compare words only')} />
      <ul className="text-[13px]">
        <li className="flex min-h-[58px] flex-wrap items-center gap-3 border-t border-line px-[18px] py-2.5">
          <span className="min-w-44 flex-1">
            <span className="block font-semibold text-strong">{t('Judge')}</span>
            <span className="block text-xs text-ink-muted">
              {judge ? t('{0} says if the answer is good', judge.model) : t('a model that reads the answer and says if it is good')}
              {settings.judge_agreement && ` · ${t('{0} of {1} the same as a person', settings.judge_agreement.same, settings.judge_agreement.total)}`}
            </span>
          </span>
          {judge ? <span className="font-mono text-xs text-link">≥ {judge.min_ci_lower.toFixed(2)}</span> : <StateChip tone="none">{t('OFF')}</StateChip>}
          <Link to={`/agents/${agent.project}/${agent.slug}/judge`} className={cn(BUTTON_BASE, BUTTON_SIZES.sm, judge ? BUTTON_VARIANTS.secondary : BUTTON_VARIANTS.primary)}>
            {judge ? t('Open') : t('Choose a judge')}
          </Link>
        </li>
        <li className="grid gap-3 border-t border-line px-[18px] py-3">
          <span>
            <span className="block font-semibold text-strong">{t('Own service')}</span>
            <span className="block text-xs text-ink-muted">{t('Your program gets the question, the answer and the expected answer, and says good or bad. No answer means ERROR, never PASS.')}</span>
          </span>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label={t('Service')}
              value={service?.name ?? ''}
              disabled={!canEdit || save.isPending}
              onChange={(event) => put({ service: event.target.value ? { name: event.target.value, min_ci_lower: service?.min_ci_lower ?? 0.7 } : null })}
            >
              <option value="">{t('none')}</option>
              {[...new Set([...services.map((item) => item.name), ...(service ? [service.name] : [])])].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectField>
            {service && (
              <SelectField
                label={t('At least this share must be good (low end)')}
                value={service.min_ci_lower}
                disabled={!canEdit || save.isPending}
                onChange={(event) => put({ service: { name: service.name, min_ci_lower: Number(event.target.value) } })}
              >
                {[...new Set([...LOW_ENDS, service.min_ci_lower])].sort().map((value) => (
                  <option key={value} value={value}>
                    {value.toFixed(2)}
                  </option>
                ))}
              </SelectField>
            )}
          </div>
        </li>
      </ul>
      {settings.judge && canEdit && (
        <div className="border-t border-line px-[18px] py-3">
          <Button size="sm" busy={save.isPending} onClick={() => put({ judge: null, judge_agreement: null })}>
            {t('Take the judge out')}
          </Button>
        </div>
      )}
    </Card>
  );
}
