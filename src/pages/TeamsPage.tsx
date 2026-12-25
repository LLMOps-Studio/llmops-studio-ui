import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useProjects, useTeams } from '../api/queries';
import type { Team } from '../api/types';
import { ArchiveButton } from '../archive/ArchiveButton';
import { EditTeam } from '../edit/details';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, Spinner, StateBar, StateChip, Tabs, type TabItem } from '../components/ui';
import { Page } from '../layout/AppShell';
import { cn } from '../lib/utils';
import { TeamMessages } from '../teams/ChannelCards';
import { CreateTeam } from '../teams/CreateTeam';
import { TeamMembers } from '../teams/TeamMembers';
import { TeamProjects } from '../teams/TeamProjects';
import { RoleTable, RollbackRule } from '../teams/TeamRules';
import { t } from '../i18n';
import { TeamInvites } from './TeamInvites';

type Tab = 'members' | 'projects' | 'messages' | 'rules';

/** One team at a time: its members with the invite links, its projects and rules (canvas: Teams). */
export function TeamsPage() {
  const teams = useTeams();
  const projects = useProjects();
  const access = useAccess();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const team = teams.data?.find((item) => item.slug === params.get('team')) ?? teams.data?.[0];
  const count = (slug: string) => projects.data?.filter((project) => project.team === slug && !project.archived).length ?? 0;
  const items: TabItem<Tab>[] = team
    ? [
        { value: 'members', label: t('Members'), count: Object.keys(team.members).length },
        { value: 'projects', label: t('Projects'), count: count(team.slug) },
        { value: 'messages', label: t('Messages') },
        { value: 'rules', label: t('Rules') },
      ]
    : [];
  const tab = items.find((item) => item.value === params.get('tab'))?.value ?? 'members';
  const canManage = team ? (access?.can('team.members', team.slug) ?? false) : false;
  return (
    <Page>
      <PageHeader crumb={`${t('Operate')} / ${t('Teams')}`} title={team?.name ?? t('Teams')} />
      {team && <Tabs label={t('Team sections')} items={items} value={tab} onChange={(value) => setParams({ team: team.slug, tab: value })} />}
      {team && !hasLead(team) && <StateBar label={t('State')} state={t('NO LEAD')} tone="wait" line={t('Nobody of the team can approve a version or manage the members. Add a lead.')} />}
      {teams.error ? (
        <ErrorState error={teams.error} />
      ) : teams.isPending ? (
        <Spinner />
      ) : (
        <div className="grid items-start gap-3.5 lg:grid-cols-[270px_minmax(0,1fr)]">
          <Card className="overflow-hidden">
            <CardHeader title={t('Teams')} />
            <ul aria-label={t('Teams')}>
              {teams.data.map((item) => (
                <li key={item.slug} className="border-t border-line">
                  <button
                    type="button"
                    aria-pressed={item === team}
                    onClick={() => setParams({ team: item.slug, tab })}
                    className={cn('flex min-h-[49px] w-full cursor-pointer items-center gap-2 px-[18px] py-1.5 text-left hover:bg-raised/45', item === team && 'bg-amber-soft/45')}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-strong">{item.name}</span>
                      <span className="block text-xs text-ink-muted">{t('{0} people, {1} projects', Object.keys(item.members).length, count(item.slug))}</span>
                    </span>
                    {!hasLead(item) && <StateChip tone="wait">{t('NO LEAD')}</StateChip>}
                  </button>
                </li>
              ))}
            </ul>
            {access?.canAdmin('team.create') && (
              <div className="flex justify-end border-t border-line px-[18px] py-3">
                <Button aria-expanded={creating} onClick={() => setCreating(!creating)}>
                  {t('New team')}
                </Button>
              </div>
            )}
          </Card>
          <div className="flex min-w-0 flex-col gap-3.5">
            {creating && (
              <CreateTeam
                onCreated={(slug) => {
                  setCreating(false);
                  setParams({ team: slug });
                }}
              />
            )}
            {!team ? (
              <Card>
                <EmptyState title={t('You are not a member of a team.')} />
              </Card>
            ) : (
              <div key={team.slug + tab} role="tabpanel" aria-label={items.find((item) => item.value === tab)?.label} className="eb-enter flex flex-col gap-3.5">
                {tab === 'members' && <TeamMembers team={team} canManage={canManage} />}
                {tab === 'members' && canManage && <TeamInvites team={team} />}
                {tab === 'projects' && <TeamProjects team={team} />}
                {tab === 'messages' && <TeamMessages team={team} />}
                {tab === 'rules' && (
                  <>
                    <Card>
                      <CardHeader title={t('Rules')} />
                      <div className="px-[18px] pb-4">
                        <RollbackRule team={team} canManage={canManage} />
                      </div>
                    </Card>
                    <Card className="overflow-hidden">
                      <CardHeader title={t('What each role may do')} />
                      <RoleTable />
                    </Card>
                    {(canManage || access?.canAdmin('team.create')) && (
                      <div className="flex gap-2">
                        {canManage && <EditTeam team={team} />}
                        {access?.canAdmin('team.create') && <ArchiveButton thing={{ kind: 'team', key: team.slug }} name={team.name} />}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </Page>
  );
}

function hasLead(team: Team): boolean {
  return Object.values(team.members).includes('lead');
}
