import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { Card, Eyebrow, GLOSSARY, HelpTip, type TermKey } from '../ui';
import { t } from '../../i18n';

/**
 * A figure card (canvas: KPI). `help` adds a small ? with the meaning of the
 * figure; `mono` sets the value in the code font; `accent` gives an amber border.
 */
export function Kpi({ label, value, hint, help, mono = false, accent = false }: { label: string; value: ReactNode; hint?: ReactNode; help?: TermKey; mono?: boolean; accent?: boolean }) {
  return (
    <Card className={cn('flex flex-col gap-1.5 rounded-xl p-4', accent && 'border-primary-500')}>
      <Eyebrow>
        {label}
        {help && <HelpTip label={t('What is {0}?', label)} title={label} text={GLOSSARY[help]} />}
      </Eyebrow>
      <p className={cn('text-[28px] leading-tight font-semibold text-strong', mono && 'font-mono text-2xl')}>{value}</p>
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </Card>
  );
}
