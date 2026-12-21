import type { ReactNode } from 'react';
import { Card, GLOSSARY, HelpTip, type TermKey } from '../ui';

/** A figure card. `help` adds a small ? with the meaning of the figure. */
export function Kpi({ label, value, hint, help }: { label: string; value: ReactNode; hint?: ReactNode; help?: TermKey }) {
  return (
    <Card className="p-4 transition-colors hover:border-line-strong">
      <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-ink-muted uppercase">
        {label}
        {help && <HelpTip label={`What is ${label}?`} text={GLOSSARY[help]} />}
      </p>
      <p className="mt-2 font-mono text-2xl text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </Card>
  );
}
