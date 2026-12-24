import { useGateSettings } from '../api/queries';
import type { Agent } from '../api/types';
import { useAccess } from '../auth/session';
import { Card, Spinner } from '../components/ui';
import { t } from '../i18n';

/** The gate settings in four lines; Edit opens the full form below. */
export function GateSettingsSummary({ agent, onEdit, editing }: { agent: Agent; onEdit: () => void; editing: boolean }) {
  const view = useGateSettings(agent.project, agent.slug);
  const canEdit = useAccess()?.canIn('agent.update', agent.team, agent.project) ?? false;
  const settings = view.data?.settings;
  const threshold = Object.values(settings?.rates ?? {})[0];
  const margin = settings?.margin ?? view.data?.suite_margin;
  const rows: [string, string][] = [
    [t('Suite'), view.data?.suite ?? '–'],
    [t('Dataset'), view.data?.dataset ?? t('built-in')],
    [t('Threshold'), threshold !== undefined ? String(threshold) : t('suite default')],
    [t('Margin'), margin !== undefined && margin !== null ? String(margin) : t('suite default')],
  ];
  return (
    <Card className="flex flex-col gap-2 px-5 py-[18px]">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-strong">{t('Gate settings')}</h2>
        {canEdit && (
          <button type="button" onClick={onEdit} aria-expanded={editing} className="text-[13px] text-link hover:underline">
            {editing ? t('Close') : t('Edit')}
          </button>
        )}
      </div>
      {view.isPending ? (
        <Spinner />
      ) : (
        <dl className="flex flex-col gap-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 text-[13px]">
              <dt className="text-ink-muted">{label}</dt>
              <dd className="truncate">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}
