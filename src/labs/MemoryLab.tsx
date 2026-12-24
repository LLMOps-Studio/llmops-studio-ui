import { useMutation } from '@tanstack/react-query';
import { ListChecks, RotateCcw, Send, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, Card, CardHeader, EmptyState, ErrorState, Mono, Term } from '../components/ui';
import { cn } from '../lib/utils';
import { rateWithInterval } from './format';
import { GoldenSetCard } from './GoldenSetCard';
import { LABS } from './labApi';
import { LabBar } from './LabBar';
import { LabShell, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import type { ChatReply, ConsistencyReport } from './types';
import { t } from '../i18n';

const lab = LABS.memory;

export const MEMORY_LAB: LabInfo = {
  title: t('Memory lab'),
  description: t('Tests short- and long-term memory in multi-turn chat. Scripted recall turns give a consistency rate with an interval.'),
  node: 'memory_chat',
  standalone: 'memory',
  api: lab,
};

interface Turn {
  message: string;
  reply: ChatReply;
  rating?: 1 | -1;
}

function newSession(): string {
  return `sess_${Math.random().toString(16).slice(2, 6)}`;
}

export function MemoryLab() {
  const [model, setModel] = useState('');
  const [session, setSession] = useState(newSession);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [message, setMessage] = useState('My name is Elif and I live in Izmir.');

  const chat = useMutation({
    mutationFn: (text: string) => lab.post<ChatReply>('/chat', { message: text, session_id: session, model: model || null }),
    onSuccess: (reply, text) => {
      setTurns((current) => [...current, { message: text, reply }]);
      setMessage('');
    },
  });
  const feedback = useMutation({
    mutationFn: ({ index, rating }: { index: number; rating: 1 | -1 }) =>
      lab.post('/feedback', { session_id: session, user_message: turns[index].message, ai_response: turns[index].reply.response, rating }),
    onSuccess: (_, { index, rating }) => setTurns((current) => current.map((turn, at) => (at === index ? { ...turn, rating } : turn))),
  });
  const consistency = useMutation({
    mutationFn: () => lab.post<ConsistencyReport>('/consistency', { model: model || null }),
  });

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (message.trim()) chat.mutate(message.trim());
  };
  const restart = () => {
    setSession(newSession());
    setTurns([]);
    chat.reset();
  };
  const writes = turns.filter((turn) => turn.reply.saved_fact);
  const wrong = turns
    .map((turn, index) => ({ turn, index }))
    .filter(({ turn }) => turn.rating === -1)
    .map(({ turn, index }) => ({ id: `${session}-${index + 1}`, question: turn.message, response: turn.reply.response, label: '', session_id: session }));

  const report = consistency.data;

  return (
    <LabShell info={MEMORY_LAB}>
      <LabBar
        busy={consistency.isPending || chat.isPending}
        result={
          report && {
            text: report.consistency_rate === 1 ? t('REMEMBERS') : t('FORGETS'),
            tone: report.consistency_rate === 1 ? 'good' : 'wait',
            line: t('{0} of {1} facts', Math.round(report.consistency_rate * report.total_recall_turns), report.total_recall_turns),
          }
        }
        ready={t('Chat with it, or run the scripted recall turns.')}
      >
        <Button variant="primary" onClick={() => consistency.mutate()} busy={consistency.isPending}>
          <ListChecks aria-hidden className="size-4" /> {t('Run consistency suite')}
        </Button>
      </LabBar>
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card>
            <CardHeader title={t('Chat')} />
            <div className="space-y-4 px-[18px] pb-4">
              {turns.length === 0 && <EmptyState title={t('Tell the agent a fact, chat about something else, then ask for the fact.')} />}
              {turns.map((turn, index) => (
                <div key={index} className="space-y-2">
                  <p className="ml-auto w-fit max-w-[80%] rounded-lg bg-primary-900/60 px-3 py-2 text-sm text-ink">{turn.message}</p>
                  <div className="w-fit max-w-[80%] space-y-2 rounded-lg border border-line bg-canvas px-3 py-2">
                    <p className="whitespace-pre-wrap text-sm text-ink">{turn.reply.response}</p>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="ghost" aria-pressed={turn.rating === 1} className={cn(turn.rating === 1 && 'text-pass')} onClick={() => feedback.mutate({ index, rating: 1 })}>
                        <ThumbsUp aria-hidden className="size-4" /> {t('Accurate')}
                      </Button>
                      <Button size="sm" variant="ghost" aria-pressed={turn.rating === -1} className={cn(turn.rating === -1 && 'text-fail')} onClick={() => feedback.mutate({ index, rating: -1 })}>
                        <ThumbsDown aria-hidden className="size-4" /> {t('Wrong')}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              {chat.error && <ErrorState error={chat.error} />}
              {feedback.error && <ErrorState error={feedback.error} />}
              <form onSubmit={send} className="flex gap-2">
                <input
                  aria-label={t('Message')}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  className="h-9 flex-1 rounded-lg border border-line-strong bg-well px-3 text-sm"
                />
                <Button type="submit" variant="primary" busy={chat.isPending} disabled={!message.trim()}>
                  <Send aria-hidden className="size-4" /> {t('Send')}
                </Button>
              </form>
            </div>
          </Card>
          <Card>
            <CardHeader title={t('Long-term memory writes')} />
            {writes.length === 0 ? (
              <EmptyState title={t('No facts saved in this session yet.')} />
            ) : (
              <ul className="divide-y divide-line">
                {writes.map((turn, index) => (
                  <li key={index} className="flex gap-3 px-4 py-2 text-sm">
                    <span className="rounded bg-pass-bg px-2 py-0.5 text-xs text-pass">{t('fact')}</span>
                    <span className="text-ink-soft">{turn.reply.saved_fact}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="border-t border-line px-4 py-2 text-xs text-ink-muted">{t('Questions are not saved as facts. 👍 and 👎 go to POST /feedback.')}</p>
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card>
            <CardHeader title={t('Session')} />
            <div className="space-y-4 px-[18px] pb-4">
              <ModelSelect value={model} onChange={setModel} />
              <p className="text-sm text-ink-soft">
                {t('Session')} <Mono>{session}</Mono>
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={restart}>
                  <RotateCcw aria-hidden className="size-4" /> {t('New session')}
                </Button>
              </div>
              <p className="text-xs text-ink-muted">{t('A new session forgets the chat history. Long-term facts stay: ask for them in the new session.')}</p>
            </div>
          </Card>
          {consistency.error && <ErrorState error={consistency.error} />}
          {consistency.data && <ConsistencyCard report={consistency.data} />}
          <GoldenSetCard rows={wrong} note={`memory chat ${session}: turns marked wrong`} what={t('turns')} />
        </div>
      </div>
    </LabShell>
  );
}

function ConsistencyCard({ report }: { report: ConsistencyReport }) {
  const n = report.total_recall_turns;
  return (
    <Card className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{t('Consistency (recall turns)')}</p>
      <p className="mt-2 font-mono text-2xl text-ink">{rateWithInterval(report.consistency_rate, report.consistency_rate_ci_lower, report.consistency_rate_ci_upper)}</p>
      <p className="mt-1 text-xs text-ink-muted">
        <Term name="wilson">{t('Wilson 95%')}</Term>, <Term name="n">n</Term> = {n}
        {n < 30 && t('. A small n gives a wide interval: add scenarios before you trust it.')}
      </p>
      <ul className="mt-3 space-y-1 text-xs">
        {report.turn_results
          .filter((turn) => turn.consistent !== null)
          .map((turn) => (
            <li key={`${turn.scenario_name}-${turn.turn_index}`} className={turn.consistent ? 'text-pass' : 'text-fail'}>
              {turn.consistent ? '✓' : '✗'} {turn.scenario_name}: “{turn.message}”
            </li>
          ))}
      </ul>
    </Card>
  );
}
