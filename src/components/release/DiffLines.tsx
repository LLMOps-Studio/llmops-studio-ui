import { cn } from '../../lib/utils';
import { t } from '../../i18n';

export interface DiffPart {
  name: string;
  before: string;
  after: string;
}

/** Settings as lines of code: the same ones in grey, a changed one as - and +. */
export function DiffLines({ parts }: { parts: DiffPart[] }) {
  const width = Math.max(...parts.map((part) => part.name.length)) + 3;
  const lines = parts.flatMap(({ name, before, after }) =>
    before === after ? [{ sign: ' ', name, value: after }] : [{ sign: '-', name, value: before }, { sign: '+', name, value: after }],
  );
  return (
    <div role="group" aria-label={t('Changes')} className="overflow-x-auto border-t border-line bg-well py-2 font-mono text-[13px] leading-[1.75]">
      {lines.map(({ sign, name, value }) => (
        <div key={sign + name} className={cn('min-w-fit px-[18px] whitespace-pre', sign === '-' ? 'bg-fail-bg/45 text-fail' : sign === '+' ? 'bg-pass-bg/60 text-pass' : 'text-ink-muted')}>
          {`${sign} ${name.padEnd(width)}${value.replaceAll('\n', ' ')}`}
        </div>
      ))}
    </div>
  );
}
