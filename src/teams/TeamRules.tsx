import { Check, Minus } from 'lucide-react';
import { useSetRollbackGate } from '../api/accounts';
import type { Team } from '../api/types';
import { Table, Td, Th, useToast } from '../components/ui';
import { t } from '../i18n';

/** The team rule for a roll back. Everybody reads it, a lead changes it. */
export function RollbackRule({ team, canManage }: { team: Team; canManage: boolean }) {
  const toast = useToast();
  const save = useSetRollbackGate(team.slug);
  const text = team.rollback_needs_gate ? t('A roll back needs a gate first.') : t('A roll back needs a note, but no gate.');
  if (!canManage) return <p className="text-xs text-ink-muted">{text}</p>;
  return (
    <label className="flex items-start gap-2.5 text-[13px] text-ink-soft">
      <input
        type="checkbox"
        className="mt-0.5 size-4 accent-primary-500"
        checked={team.rollback_needs_gate}
        disabled={save.isPending}
        onChange={(event) => save.mutate(event.target.checked, { onError: (error) => toast(error.message, 'error') })}
      />
      <span>
        {t('A roll back needs a gate')}
        <span className="block text-xs text-ink-muted">{t('Off: a lead can put an earlier production version back at once, with a note.')}</span>
      </span>
    </label>
  );
}

/** What each role may do in a project (roles.yaml of the studio). */
const ABILITIES: [what: string, viewer: boolean, reviewer: boolean, engineer: boolean, lead: boolean][] = [
  [t('See agents, gates, runs and data'), true, true, true, true],
  [t('Run and stop a gate, write a comment'), false, true, true, true],
  [t('Make agents and versions, change data, use the labs'), false, false, true, true],
  [t('Make a version a candidate'), false, false, true, true],
  [t('Put a version live, roll back, retire'), false, false, false, true],
  [t('Manage the members and the rules'), false, false, false, true],
];
const ROLES = ['viewer', 'reviewer', 'engineer', 'lead'];

export function RoleTable() {
  return (
    <Table aria-label={t('What each role may do')}>
      <thead>
        <tr>
          <Th>{t('What')}</Th>
          {ROLES.map((role) => (
            <Th key={role} className="normal-case">
              {role}
            </Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ABILITIES.map(([what, ...roles]) => (
          <tr key={what}>
            <Td className="text-ink">{what}</Td>
            {roles.map((yes, index) => (
              <Td key={ROLES[index]}>{yes ? <Check aria-label={t('yes')} className="size-4 text-done" /> : <Minus aria-label={t('no')} className="size-4 text-ink-muted" />}</Td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
