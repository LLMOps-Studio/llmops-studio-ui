import { useQueries } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useState } from 'react';
import { projectChannelQuery, useProjectChannel, useSaveProjectChannel, useSaveTeamChannel, useTeamChannel, useTestProjectChannel, useTestTeamChannel } from '../api/platform';
import { useProjects } from '../api/queries';
import type { ProjectChannel, Team, TeamChannel } from '../api/types';
import { useAccess } from '../auth/session';
import { Button, Card, CardHeader, ErrorState, SelectField, Spinner, StateChip, Table, Td, TextField, Th, useToast, type StateTone } from '../components/ui';
import { t } from '../i18n';
import { formatAgo } from '../lib/format';
import { cn } from '../lib/utils';

type Way = ProjectChannel['way'];
const WAYS: { value: Way; label: string; chip: string; tone: StateTone }[] = [
  { value: 'team', label: t('Team channel'), chip: t('TEAM CHANNEL'), tone: 'none' },
  { value: 'own', label: t('Own channel'), chip: t('OWN CHANNEL'), tone: 'good' },
  { value: 'inbox', label: t('Inbox only'), chip: t('INBOX ONLY'), tone: 'none' },
];

/** Where the messages of a team go: one address, and what each project does with it (canvas: Teams, Messages). */
export function TeamMessages({ team }: { team: Team }) {
  const access = useAccess();
  const projects = (useProjects().data ?? []).filter((project) => project.team === team.slug && !project.archived && project.member);
  const [open, setOpen] = useState<string | null>(null);
  const channel = useTeamChannel(team.slug);
  const channels = useQueries({ queries: projects.map((project) => projectChannelQuery(project.slug)) });
  const chosen = projects.find((project) => project.slug === open) ?? projects[0];
  if (channel.error) return <ErrorState error={channel.error} />;
  if (channel.isPending) return <Spinner />;
  return (
    <>
      <TeamChannelCard key={`${team.slug}-${channel.data.host}`} channel={channel.data} canManage={access?.can('team.members', team.slug) ?? false} />
      {projects.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader title={t('Who hears what')} />
          <Table>
            <thead>
              <tr>
                <Th>{t('Project')}</Th>
                <Th>{t('Goes to')}</Th>
                <Th>{t('Address')}</Th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project, index) => {
                const own = channels[index].data;
                const way = WAYS.find((item) => item.value === own?.way);
                return (
                  <tr key={project.slug} className={cn(project === chosen && 'bg-amber-soft/45')}>
                    <Td>
                      <button type="button" aria-pressed={project === chosen} onClick={() => setOpen(project.slug)} className="font-semibold text-strong hover:underline">
                        {project.name}
                      </button>
                    </Td>
                    <Td>{way && <StateChip tone={way.tone}>{way.chip}</StateChip>}</Td>
                    <Td className="font-mono text-xs text-ink-muted">{own?.way === 'own' ? own.host || '–' : own?.way === 'inbox' ? '–' : channel.data.host || '–'}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      )}
      {chosen && (
        <ProjectChannelCard key={chosen.slug} project={chosen.slug} name={chosen.name} teamHost={channel.data.host ?? ''} canManage={access?.canIn('project.write', team.slug, chosen.slug) ?? false} />
      )}
    </>
  );
}

function Toggle({ label, hint, checked, disabled, onChange }: { label: string; hint: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 text-[13px]">
      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-primary-600)]" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>
        <span className="block font-medium text-strong">{label}</span>
        <span className="block text-xs text-ink-muted">{hint}</span>
      </span>
    </label>
  );
}

/** Whether the address may get messages, and when the last one went. */
function ChannelState({ channel }: { channel: Pick<TeamChannel, 'host' | 'state' | 'last_error' | 'last_sent_at'> }) {
  if (!channel.host) return null;
  const line =
    channel.state === 'asked'
      ? t('{0} waits for an admin (Operate, Providers).', channel.host)
      : channel.state === 'refused'
        ? t('An admin refused {0}.', channel.host)
        : channel.last_error
          ? t('{0} did not take the last message: {1}', channel.host, channel.last_error)
          : channel.last_sent_at
            ? t('Last message to {0}: {1}', channel.host, formatAgo(channel.last_sent_at))
            : t('Goes to {0}. No message yet.', channel.host);
  const tone: StateTone = channel.state === 'asked' ? 'wait' : channel.state === 'refused' || channel.last_error ? 'bad' : 'good';
  const word = channel.state === 'asked' ? t('WAITS FOR ADMIN') : channel.state === 'refused' ? t('REFUSED') : channel.last_error ? t('NO ANSWER') : t('ALLOWED');
  return (
    <p role="status" className="flex flex-wrap items-center gap-2 text-[13px] text-ink-soft">
      <StateChip tone={tone}>{word}</StateChip>
      {line}
    </p>
  );
}

function AddressField({ host, value, onChange, disabled, error }: { host: string; value: string; onChange: (value: string) => void; disabled: boolean; error?: string }) {
  return (
    <TextField
      label={t('Address')}
      type="url"
      value={value}
      disabled={disabled}
      placeholder={host ? t('kept: {0}', host) : 'https://hooks.slack.com/services/…'}
      onChange={(event) => onChange(event.target.value)}
      hint={host ? t('Stored encrypted. Write a new address to replace it.') : t('A webhook of Slack, Discord, Teams or any other address.')}
      error={error}
    />
  );
}

function TeamChannelCard({ channel, canManage }: { channel: TeamChannel; canManage: boolean }) {
  const save = useSaveTeamChannel(channel.team);
  const test = useTestTeamChannel(channel.team);
  const toast = useToast();
  const [url, setUrl] = useState('');
  const put = (change: { url?: string; on_action?: boolean; morning?: boolean }) =>
    save.mutate(
      { url: null, on_action: channel.on_action ?? true, morning: channel.morning ?? true, ...change },
      {
        onSuccess: () => {
          setUrl('');
          toast(t('Saved, in use now.'), 'success');
        },
      },
    );
  return (
    <Card>
      <CardHeader title={t('Team channel')} note={t('Slack, Teams or any webhook')} />
      <div className="grid gap-4 border-t border-line p-[18px]">
        <ChannelState channel={channel} />
        <AddressField host={channel.host ?? ''} value={url} onChange={setUrl} disabled={!canManage} error={save.error?.message} />
        <Toggle
          label={t('When a person must act')}
          hint={t('A live version fails or is not checked. Something waits for approval.')}
          checked={channel.on_action ?? true}
          disabled={!canManage || save.isPending}
          onChange={(on_action) => put({ on_action })}
        />
        <Toggle
          label={t('Every morning, also when all is good')}
          hint={t('If this message does not come, Evenbeam itself does not run.')}
          checked={channel.morning ?? true}
          disabled={!canManage || save.isPending}
          onChange={(morning) => put({ morning })}
        />
        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" busy={save.isPending} disabled={!url.trim()} onClick={() => put({ url: url.trim() })}>
              {t('Save the address')}
            </Button>
            <Button
              busy={test.isPending}
              disabled={!channel.host}
              onClick={() =>
                test.mutate(undefined, {
                  onSuccess: (sent) => (sent.last_error ? toast(sent.last_error, 'error') : toast(t('Test sent.'), 'success')),
                  onError: (error) => toast(error.message, 'error'),
                })
              }
            >
              <Send aria-hidden className="size-4" /> {t('Send a test')}
            </Button>
            {channel.host && (
              <Button variant="ghost" busy={save.isPending} onClick={() => put({ url: '' })}>
                {t('Remove the address')}
              </Button>
            )}
          </div>
        ) : (
          <p className="text-xs text-ink-muted">{t('A lead of the team changes the channel.')}</p>
        )}
      </div>
    </Card>
  );
}

function ProjectChannelCard({ project, name, teamHost, canManage }: { project: string; name: string; teamHost: string; canManage: boolean }) {
  const channel = useProjectChannel(project);
  return (
    <Card>
      <CardHeader title={t('{0}: messages', name)} />
      {channel.error ? (
        <ErrorState error={channel.error} />
      ) : channel.data ? (
        <ProjectChannelForm key={`${channel.data.way}-${channel.data.host}`} channel={channel.data} teamHost={teamHost} canManage={canManage} />
      ) : (
        <Spinner />
      )}
    </Card>
  );
}

function ProjectChannelForm({ channel, teamHost, canManage }: { channel: ProjectChannel; teamHost: string; canManage: boolean }) {
  const save = useSaveProjectChannel(channel.project);
  const test = useTestProjectChannel(channel.project);
  const toast = useToast();
  const [way, setWay] = useState<Way>(channel.way);
  const [url, setUrl] = useState('');
  const put = (change: { way?: Way; url?: string; also_team?: boolean }) =>
    save.mutate(
      { way, url: null, also_team: channel.also_team ?? false, on_action: channel.on_action ?? true, morning: channel.morning ?? true, ...change },
      {
        onSuccess: () => {
          setUrl('');
          toast(t('Saved, in use now.'), 'success');
        },
      },
    );
  const choose = (next: Way) => {
    setWay(next);
    // An own channel needs its address first.
    if (next !== 'own' || channel.host) put({ way: next });
  };
  return (
    <div className="grid gap-4 border-t border-line p-[18px]">
      <SelectField
        label={t('Send to')}
        value={way}
        disabled={!canManage || save.isPending}
        onChange={(event) => choose(event.target.value as Way)}
        error={way !== 'own' ? save.error?.message : undefined}
      >
        {WAYS.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </SelectField>
      {way === 'own' ? (
        <>
          <ChannelState channel={channel} />
          <AddressField host={channel.host ?? ''} value={url} onChange={setUrl} disabled={!canManage} error={save.error?.message} />
          <Toggle
            label={t('Also tell the team channel')}
            hint={t('Off: the team channel never shows the name or the numbers of this project, also not in the morning summary.')}
            checked={channel.also_team ?? false}
            disabled={!canManage || save.isPending || channel.way !== 'own'}
            onChange={(also_team) => put({ also_team })}
          />
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" busy={save.isPending} disabled={!url.trim()} onClick={() => put({ way: 'own', url: url.trim() })}>
                {t('Save the address')}
              </Button>
              <Button
                busy={test.isPending}
                disabled={!channel.host || channel.way !== 'own'}
                onClick={() =>
                  test.mutate(undefined, {
                    onSuccess: (sent) => (sent.last_error ? toast(sent.last_error, 'error') : toast(t('Test sent.'), 'success')),
                    onError: (error) => toast(error.message, 'error'),
                  })
                }
              >
                <Send aria-hidden className="size-4" /> {t('Send a test')}
              </Button>
            </div>
          )}
        </>
      ) : (
        <p className="text-[13px] text-ink-muted">
          {way === 'inbox'
            ? t('Nothing leaves the app. Owners and leads see it in their inbox.')
            : teamHost
              ? t('Goes to {0}. Everybody in that channel can read it.', teamHost)
              : t('The team has no channel yet, so it stays in the inbox.')}
        </p>
      )}
    </div>
  );
}
