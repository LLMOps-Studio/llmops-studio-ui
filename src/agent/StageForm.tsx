import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { useChangeStage, useTeams } from '../api/queries';
import type { Agent, Stage, Version } from '../api/types';
import { Button, Card, TextAreaField, useToast } from '../components/ui';
import { t } from '../i18n';

/** The note of a stage change. It goes to the version and the audit log. */
export function StageForm({ agent, version, production, to, onDone }: { agent: Agent; version: Version; production: Version | undefined; to: Stage; onDone: () => void }) {
  const toast = useToast();
  const stage = useChangeStage();
  const teams = useTeams();
  const [note, setNote] = useState('');
  const rollback = version.stage === 'retired' && version.can_roll_back;
  const rule = teams.data?.find((team) => team.slug === agent.team)?.rollback_needs_gate ?? false;
  const gateFirst = rollback && rule && version.last_gate !== 'PASS';
  // Production without a PASS is an admin override: the note is required.
  const override = to === 'production' && !rollback && version.last_gate !== 'PASS';
  const save = () =>
    stage.mutate(
      { project: agent.project, agent: agent.slug, number: version.number, stage: to, reason: note.trim() },
      {
        onSuccess: () => {
          toast(t('v{0} is now {1}.', version.number, to), 'success');
          onDone();
        },
        onError: (error) => toast(error.message, 'error'),
      },
    );
  return (
    <Card className="eb-pop border-primary-500/60 p-5">
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <TextAreaField
          label={t('Decision note for {0}', to)}
          rows={2}
          autoFocus
          value={note}
          required={override || rollback}
          onChange={(event) => setNote(event.target.value)}
          hint={StageHint.of({ version, production, gateFirst, rollback, override })}
        />
        <div className="flex gap-2">
          <Button size="sm" type="submit" variant="primary" busy={stage.isPending}>
            <Check aria-hidden className="size-4" /> {t('Confirm')}
          </Button>
          <Button size="sm" variant="ghost" onClick={onDone}>
            <X aria-hidden className="size-4" /> {t('Cancel')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

class StageHint {
  static of(state: { version: Version; production: Version | undefined; gateFirst: boolean; rollback: boolean; override: boolean }): string {
    const { version, production } = state;
    if (state.gateFirst) return t('A rule of this team asks for a gate first, and the last gate of v{0} is not PASS. Run a gate below, then roll back.', version.number);
    if (state.rollback && production) {
      return t('v{0} was in production before. It takes the place of v{1} now, without a new gate. Write why: the note stays with the version and in the audit log.', version.number, production.number);
    }
    if (state.rollback) return t('v{0} was in production before. It goes back now, without a new gate. Write why: the note stays with the version and in the audit log.', version.number);
    if (state.override) return t('The latest gate is not PASS: only an admin can do this, and the note is required. It goes to the audit log.');
    return t('Why this change? Optional; kept with the version and in the audit log.');
  }
}
