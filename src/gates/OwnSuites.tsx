import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useOwnSuites, useSaveOwnSuite } from '../api/suites';
import type { OwnSuite, SuiteDetail } from '../api/types';
import { Button, Card, CardHeader, ErrorState, SelectField, StateChip, TextField, type StateTone } from '../components/ui';
import { t } from '../i18n';
import { useSelectedProject, useWritableProjects } from '../projects/ProjectContext';

const STATES: Record<OwnSuite['state'], { word: string; tone: StateTone }> = {
  draft: { word: t('DRAFT'), tone: 'none' },
  proposed: { word: t('PROPOSED'), tone: 'wait' },
  published: { word: t('PUBLISHED'), tone: 'good' },
};

/** The own gates of the project and the start of a new one from the gate on the page. */
export function OwnSuites({ detail }: { detail: SuiteDetail }) {
  const project = useSelectedProject();
  const own = useOwnSuites(project ?? '*');
  const writable = useWritableProjects('version.create');
  const [making, setMaking] = useState(false);
  return (
    <Card>
      <CardHeader
        title={t('Own gates')}
        note={t('start from a gate, change its limits, a lead publishes it')}
        actions={
          writable.length > 0 && (
            <Button size="sm" variant="primary" aria-expanded={making} onClick={() => setMaking(!making)}>
              {t('Make your own from {0}', detail.name)}
            </Button>
          )
        }
      />
      {making && <NewSuite key={detail.name} detail={detail} projects={writable} />}
      {own.error ? (
        <ErrorState error={own.error} />
      ) : own.data?.length ? (
        <ul aria-label={t('Own gates')}>
          {own.data.map((item) => (
            <li key={`${item.project}/${item.name}`} className="flex min-h-[52px] flex-wrap items-center gap-3 border-t border-line px-[18px] py-2 text-[13px]">
              <span className="min-w-40 flex-1">
                <Link to={`/suites/${item.project}/${item.name}`} className="block font-semibold text-strong hover:underline">
                  {item.name}
                </Link>
                <span className="text-xs text-ink-muted">
                  {[item.project, t('from {0}', item.base), item.used_by.length > 0 && t('{0} uses it', item.used_by.join(', '))].filter(Boolean).join(' · ')}
                </span>
              </span>
              <StateChip tone={STATES[item.state].tone}>{STATES[item.state].word}</StateChip>
            </li>
          ))}
        </ul>
      ) : (
        !making && <p className="border-t border-line px-[18px] py-3 text-[13px] text-ink-muted">{t('No own gate yet.')}</p>
      )}
    </Card>
  );
}

function NewSuite({ detail, projects }: { detail: SuiteDetail; projects: { slug: string; name: string }[] }) {
  const [project, setProject] = useState(projects[0].slug);
  const save = useSaveOwnSuite(project);
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { name: name.trim(), base: `${detail.suite.name}@${detail.suite.version ?? '1'}`, suite: { ...detail.suite, name: name.trim() } },
      { onSuccess: (own) => navigate(`/suites/${own.project}/${own.name}`) },
    );
  };
  return (
    <form onSubmit={submit} aria-label={t('New gate')} className="grid gap-4 border-t border-line p-[18px] sm:grid-cols-[1fr_1fr_auto] sm:items-start">
      <TextField
        label={t('Name')}
        value={name}
        placeholder={`${detail.name}-strict`}
        onChange={(event) => setName(event.target.value.toLowerCase())}
        hint={t('Small letters, numbers and “-”.')}
        error={save.error?.message}
      />
      <SelectField label={t('Project')} value={project} onChange={(event) => setProject(event.target.value)}>
        {projects.map((item) => (
          <option key={item.slug} value={item.slug}>
            {item.name}
          </option>
        ))}
      </SelectField>
      <Button type="submit" variant="primary" className="sm:mt-[26px]" busy={save.isPending} disabled={!/^[a-z0-9][a-z0-9-]*$/.test(name.trim())}>
        {t('Start the draft')}
      </Button>
    </form>
  );
}
