import { useState, type FormEvent } from 'react';
import { useProviderProjects, useSetProviderAccess } from '../api/queries';
import type { ProjectName } from '../api/types';
import { Button, ErrorState, Modal, Spinner, Td, TextField, useToast } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';

/** One provider with the projects that may use it. `projects` null: every project. */
export function ProviderProjectsRow({ provider, projects }: { provider: string; projects: string[] | null }) {
  const [open, setOpen] = useState(false);
  const names = useProviderProjects();
  const nameOf = (slug: string) => names.data?.find((item) => item.slug === slug)?.name ?? slug;
  return (
    <tr>
      <Td className="font-semibold text-strong">{provider}</Td>
      <Td>
        <span className="flex flex-wrap gap-1.5">
          {projects === null ? (
            t('every project')
          ) : projects.length === 0 ? (
            <span className="text-warn">{t('no project')}</span>
          ) : (
            projects.map((slug) => (
              <span key={slug} title={slug} className="rounded-full border border-line-strong bg-well px-2.5 py-0.5 text-xs text-ink">
                {nameOf(slug)}
              </span>
            ))
          )}
        </span>
      </Td>
      <Td className="text-right">
        <Button size="sm" aria-haspopup="dialog" aria-label={t('Choose the projects of {0}', provider)} onClick={() => setOpen(true)}>
          {t('Choose projects')}
        </Button>
        {open && (
          <Modal title={t('Who may use {0}?', provider)} onClose={() => setOpen(false)}>
            {names.error ? <ErrorState error={names.error} /> : names.isPending ? <Spinner /> : <ProjectChoice provider={provider} projects={projects} names={names.data} onDone={() => setOpen(false)} />}
          </Modal>
        )}
      </Td>
    </tr>
  );
}

const LINE = 'flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-left text-sm text-ink hover:bg-raised';
const BOX = 'size-[18px] shrink-0 accent-[#f59e0b]';

function ProjectChoice({ provider, projects, names, onDone }: { provider: string; projects: string[] | null; names: ProjectName[]; onDone: () => void }) {
  const save = useSetProviderAccess();
  const toast = useToast();
  const [every, setEvery] = useState(projects === null);
  const [chosen, setChosen] = useState<string[]>(projects ?? []);
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState('');
  // An archived project is not in the list of names; it stays in the choice.
  const all = [...names, ...(projects ?? []).filter((slug) => !names.some((item) => item.slug === slug)).map((slug): ProjectName => ({ slug, name: slug, team: null }))];
  const term = search.trim().toLowerCase();
  const shown = all.filter((item) => !term || `${item.name} ${item.slug} ${item.team ?? ''}`.toLowerCase().includes(term));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { provider, projects: every ? null : chosen, reason: reason.trim() },
      {
        onSuccess: () => {
          toast(every ? t('{0}: every project.', provider) : t('{0}: {1} project(s).', provider, chosen.length), 'success');
          onDone();
        },
      },
    );
  };
  return (
    <form onSubmit={submit} className="grid gap-4 p-[18px] text-left">
      <fieldset className="grid gap-1">
        <legend className="sr-only">{t('Projects')}</legend>
        <label className={LINE}>
          <input type="radio" name="who" className={BOX} checked={every} onChange={() => setEvery(true)} /> {t('Every project')}
        </label>
        <label className={LINE}>
          <input type="radio" name="who" className={BOX} checked={!every} onChange={() => setEvery(false)} /> {t('Only the projects that I choose')}
        </label>
      </fieldset>
      {!every && (
        <div className="grid gap-2">
          {all.length > 8 && <TextField label={t('Search projects')} value={search} onChange={(event) => setSearch(event.target.value)} />}
          <ul aria-label={t('Projects')} className="max-h-64 overflow-y-auto rounded-xl border border-line p-1.5">
            {shown.map((item) => {
              const on = chosen.includes(item.slug);
              return (
                <li key={item.slug}>
                  <label className={cn(LINE, on && 'bg-amber-soft/45')}>
                    <input type="checkbox" className={BOX} checked={on} onChange={() => setChosen(on ? chosen.filter((slug) => slug !== item.slug) : [...chosen, item.slug])} />
                    <span className="min-w-0 flex-1 truncate">{item.name}</span>
                    <span className="text-xs text-ink-muted">{item.team ? t('team {0}', item.team) : t('personal')}</span>
                  </label>
                </li>
              );
            })}
            {shown.length === 0 && <li className="px-2.5 py-2 text-sm text-ink-muted">{t('No project matches.')}</li>}
          </ul>
          <p className={cn('text-xs', chosen.length ? 'text-ink-muted' : 'text-warn')}>{chosen.length ? t('{0} chosen. Other projects cannot use {1}.', chosen.length, provider) : t('Nothing chosen: no project can use {0}.', provider)}</p>
        </div>
      )}
      <TextField label={t('Reason (audit log, optional)')} value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
      {save.error && <ErrorState error={save.error} />}
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>{t('Cancel')}</Button>
        <Button type="submit" variant="primary" busy={save.isPending}>
          {t('Save')}
        </Button>
      </div>
    </form>
  );
}
