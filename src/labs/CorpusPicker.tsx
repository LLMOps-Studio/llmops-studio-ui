import { useState } from 'react';
import { fetchAssetFile, useAsset, useAssets } from '../api/queries';
import { SelectField } from '../components/ui';
import { t } from '../i18n';

/**
 * Picks a corpus version of the project and gives its file. Shows nothing
 * when the project has no corpus.
 */
export function CorpusPicker({ onPick }: { onPick: (file: File, label: string) => void }) {
  const corpora = useAssets('corpus');
  const [id, setId] = useState<number | null>(null);
  const detail = useAsset(id);
  if (!corpora.data?.length) return null;

  const pick = async (number: number) => {
    const version = detail.data?.history.find((item) => item.number === number);
    if (!detail.data || !version) return;
    const file = await fetchAssetFile(detail.data.id, number, `${detail.data.name}-v${number}.${version.media_type}`);
    onPick(file, `${detail.data.name} v${number} · sha ${version.sha256.slice(0, 12)}`);
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SelectField label={t('Saved corpus')} value={id ?? ''} onChange={(event) => setId(event.target.value ? Number(event.target.value) : null)}>
        <option value="">{t('None')}</option>
        {corpora.data.map((asset) => (
          <option key={asset.id} value={asset.id}>
            {asset.name}
          </option>
        ))}
      </SelectField>
      {detail.data && (
        <SelectField label={t('Corpus version')} defaultValue="" onChange={(event) => event.target.value && void pick(Number(event.target.value))}>
          <option value="">{t('Choose…')}</option>
          {detail.data.history.map((version) => (
            <option key={version.number} value={version.number}>
              v{version.number} · {version.media_type} · {version.sha256.slice(0, 8)}
            </option>
          ))}
        </SelectField>
      )}
    </div>
  );
}
