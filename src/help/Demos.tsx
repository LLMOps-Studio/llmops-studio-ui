import { DoorClosed, DoorOpen } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, IntervalTrack, Segmented, VerdictBadge } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { nodeSay } from '../studio/nodeArt';
import { NodePicture } from '../studio/NodePicture';
import { Wilson } from './Wilson';

const LIMIT = 0.7;
const MIN_ROWS = 30;
const SIZES = ['10', '40', '100'] as const;

/** Squares to click: each is one question. The band and the verdict follow. */
export function BandDemo() {
  const [size, setSize] = useState<(typeof SIZES)[number]>('40');
  const [wrong, setWrong] = useState<Set<number>>(new Set([3, 11, 26, 34]));
  const n = Number(size);
  const right = n - [...wrong].filter((index) => index < n).length;
  const band = Wilson.interval(right, n);
  const verdict = n < MIN_ROWS ? 'NOT_ENOUGH_DATA' : band.lower >= LIMIT ? 'PASS' : 'FAIL';
  const toggle = (index: number) => {
    const next = new Set(wrong);
    if (!next.delete(index)) next.add(index);
    setWrong(next);
  };
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-semibold text-strong">{t('{0} of {1} right', right, n)}</span>
        <Segmented label={t('Rows')} value={size} onChange={setSize} options={SIZES.map((value) => ({ value, label: t('{0} rows', value) }))} />
      </div>
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: n }, (_, index) => (
          <button
            key={index}
            type="button"
            aria-pressed={!wrong.has(index)}
            aria-label={t('Question {0}', index + 1)}
            onClick={() => toggle(index)}
            className={cn('size-5 rounded transition-colors', wrong.has(index) ? 'bg-fail-bar' : 'bg-pass-bar')}
          />
        ))}
      </div>
      <IntervalTrack size="lg" lower={band.lower} upper={band.upper} point={right / n} threshold={LIMIT} tone={verdict === 'PASS' ? 'pass' : verdict === 'FAIL' ? 'fail' : 'nd'} label={t('interval {0} to {1}', band.lower.toFixed(2), band.upper.toFixed(2))} />
      <div role="status" className="flex flex-wrap items-center gap-3 text-[13px] text-ink">
        <VerdictBadge verdict={verdict} />
        {verdict === 'NOT_ENOUGH_DATA'
          ? t('Fewer than {0} rows: the gate does not decide.', MIN_ROWS)
          : t('The low end is {0}, the limit is {1}.', band.lower.toFixed(2), LIMIT.toFixed(2))}
      </div>
    </Card>
  );
}

/** The door to production: it opens only after a PASS. */
export function DoorDemo() {
  const [verdict, setVerdict] = useState<'none' | 'FAIL' | 'PASS'>('none');
  const [live, setLive] = useState<boolean | null>(null);
  const open = verdict === 'PASS';
  const Door = open ? DoorOpen : DoorClosed;
  const choose = (value: typeof verdict) => {
    setVerdict(value);
    setLive(null);
  };
  return (
    <Card className="flex flex-col gap-4 p-5">
      <Segmented
        label={t('The gate says')}
        value={verdict}
        onChange={choose}
        options={[
          { value: 'none', label: t('no gate yet') },
          { value: 'FAIL', label: 'FAIL' },
          { value: 'PASS', label: 'PASS' },
        ]}
      />
      <div className="flex items-center gap-4">
        <span className={cn('rounded-lg border border-line-strong bg-well px-3 py-2 font-mono text-sm text-strong transition-transform duration-500', live && 'translate-x-6')}>v2</span>
        <Door aria-hidden className={cn('size-10 transition-colors', open ? 'text-done' : 'text-ink-muted')} />
        <span className="text-sm text-ink-muted">{t('production')}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={() => setLive(open)}>
          {t('Promote to production')}
        </Button>
        {live !== null && (
          <span role="status" className={cn('text-[13px]', live ? 'text-pass' : 'text-fail')}>
            {live ? t('v2 is live. v1 is retired and can come back.') : verdict === 'FAIL' ? t('Refused: the last gate is FAIL.') : t('Refused: run a gate first.')}
          </span>
        )}
      </div>
    </Card>
  );
}

const LINE = ['dataset_loader', 'generate', 'match_scorer', 'gate'];
const NAMES: Record<string, string> = { dataset_loader: t('Dataset'), generate: t('Generate'), match_scorer: t('Match scorer'), gate: t('Gate') };
const COLOURS = ['#60a5fa', '#a78bfa', '#4ade80', '#4ade80'];

/** The usual line of nodes; each shows what goes in and what comes out. */
export function NodesDemo() {
  return (
    <ol aria-label={t('A workflow')} className="grid gap-3 sm:grid-cols-4">
      {LINE.map((type, index) => (
        <li key={type} className="eb-art-host flex flex-col gap-2.5 overflow-hidden rounded-xl border border-line-strong bg-pop p-3.5">
          <span className="text-[13px] font-semibold" style={{ color: COLOURS[index] }}>
            {index + 1}. {NAMES[type]}
          </span>
          <NodePicture type={type} />
          <span className="text-[13px] leading-snug text-ink-soft">{nodeSay(type)}</span>
        </li>
      ))}
    </ol>
  );
}
