import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { keys, useUsers } from '../api/queries';
import { Button, Card, CardHeader, ErrorState, SelectField, TextField, useToast } from '../components/ui';
import { t } from '../i18n';

/** The form of the admin for a new team and its first lead. */
export function CreateTeam({ onCreated }: { onCreated: (slug: string) => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [lead, setLead] = useState('');
  const users = useUsers(true);
  const create = useMutation({
    mutationFn: async () => (await api.POST('/api/v1/teams', { body: { slug, name, lead: lead || null } })).data,
    onSuccess: () => {
      setSlug('');
      setName('');
      setLead('');
      toast(t('Team {0} created.', slug), 'success');
      void queryClient.invalidateQueries({ queryKey: keys.teams });
      onCreated(slug);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <Card>
      <CardHeader title={t('New team')} />
      <form onSubmit={submit} className="grid gap-4 px-5 pb-5 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-start">
        <TextField label={t('Slug')} required pattern="[a-z0-9-]+" hint={t('Lowercase letters, digits and dashes.')} value={slug} onChange={(e) => setSlug(e.target.value)} />
        <TextField label={t('Name')} required value={name} onChange={(e) => setName(e.target.value)} />
        <SelectField label={t('Lead')} hint={t('The lead adds the members and can change the rules of the team.')} value={lead} onChange={(e) => setLead(e.target.value)}>
          <option value="">{t('Choose later')}</option>
          {(users.data ?? [])
            .filter((user) => user.is_active)
            .map((user) => (
              <option key={user.id} value={user.username}>
                {user.display_name || user.username}
              </option>
            ))}
        </SelectField>
        <div className="sm:pt-[26px]">
          <Button type="submit" variant="primary" busy={create.isPending}>
            {t('Create')}
          </Button>
        </div>
      </form>
      {create.error && (
        <div className="px-4 pb-4">
          <ErrorState error={create.error} />
        </div>
      )}
    </Card>
  );
}
