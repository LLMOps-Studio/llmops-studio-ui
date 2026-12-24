import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTeams } from '../api/queries';
import type { Team } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, EmptyState, ErrorState, Mono, PageHeader, SelectField, Spinner, Tabs, type TabItem } from '../components/ui';
import { Page } from '../layout/AppShell';
import { CreateTeam } from '../teams/CreateTeam';
import { TeamMembers } from '../teams/TeamMembers';
import { TeamProjects } from '../teams/TeamProjects';
import { RoleTable, RollbackRule } from '../teams/TeamRules';
import { t } from '../i18n';
import { TeamInvites } from './TeamInvites';

type Tab = 'members' | 'projects' | 'invites' | 'rules';

/** One team at a time: its members, projects, invite links and rules. */
export function TeamsPage() {
  const teams = useTeams();
  const access = useAccess();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const team = teams.data?.find((item) => item.slug === params.get('team')) ?? teams.data?.[0];
  const tab = (params.get('tab') as Tab | null) ?? 'members';
  return (
    <Page>
      <PageHeader
        title={t('Teams')}
        description={t('Members and their roles. A lead of the team is a lead in each of its projects.')}
        actions={
          <>
            {team && (teams.data?.length ?? 0) > 1 && (
              <div className="w-56">
                <SelectField label={t('Team')} value={team.slug} onChange={(event) => setParams({ team: event.target.value, tab })}>
                  {teams.data?.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {Object.values(item.members).includes('lead') ? item.name : t('{0} · no lead', item.name)}
                    </option>
                  ))}
                </SelectField>
              </div>
            )}
            {access?.canAdmin('team.create') && (
              <Button variant="primary" aria-expanded={creating} onClick={() => setCreating(!creating)} className="self-end">
                <Plus aria-hidden className="size-4" /> {t('New team')}
              </Button>
            )}
          </>
        }
      />
      {creating && (
        <CreateTeam
          onCreated={(slug) => {
            setCreating(false);
            setParams({ team: slug });
          }}
        />
      )}
      {teams.error ? (
        <ErrorState error={teams.error} />
      ) : teams.isPending ? (
        <Spinner />
      ) : !team ? (
        <Card>
          <EmptyState title={t('You are not a member of a team.')} />
        </Card>
      ) : (
        <TeamView key={team.slug} team={team} tab={tab} onTab={(value) => setParams({ team: team.slug, tab: value })} canManage={access?.can('team.members', team.slug) ?? false} />
      )}
    </Page>
  );
}

function TeamView({ team, tab, onTab, canManage }: { team: Team; tab: Tab; onTab: (tab: Tab) => void; canManage: boolean }) {
  const count = Object.keys(team.members).length;
  const items: TabItem<Tab>[] = [
    { value: 'members', label: t('Members'), count },
    { value: 'projects', label: t('Projects') },
    ...(canManage ? [{ value: 'invites' as const, label: t('Invite links') }] : []),
    { value: 'rules', label: t('Rules') },
  ];
  const shown = items.some((item) => item.value === tab) ? tab : 'members';
  return (
    <Card aria-label={team.name} className="flex flex-col gap-4 rounded-2xl p-5">
      <div className="flex items-start gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold text-strong">{team.name}</h2>
          <span className="text-xs text-ink-muted">
            {t('team')} <Mono className="text-xs">{team.slug}</Mono>
          </span>
        </div>
        <span className="flex-1" />
        {!Object.values(team.members).includes('lead') && (
          <span className="rounded-full bg-amber-soft px-2.5 py-[3px] text-[11px] font-bold text-link" title={t('Add a lead: only a lead manages the members and the gate settings.')}>
            {t('no lead')}
          </span>
        )}
      </div>
      <Tabs label={t('Team sections')} items={items} value={shown} onChange={onTab} />
      <div key={shown} role="tabpanel" aria-label={items.find((item) => item.value === shown)?.label} className="flex flex-col gap-4">
        {shown === 'members' && <TeamMembers team={team} canManage={canManage} />}
        {shown === 'projects' && <TeamProjects team={team} />}
        {shown === 'invites' && <TeamInvites team={team} />}
        {shown === 'rules' && (
          <>
            <RollbackRule team={team} canManage={canManage} />
            <RoleTable />
          </>
        )}
      </div>
    </Card>
  );
}
