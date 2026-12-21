import { I18n, t } from '.';

/** EN / TR switch of the top bar and the sign-in page. A change reloads the page. */
export function LanguageButton() {
  const next = I18n.LANGUAGES.find((language) => language.code !== I18n.language)!;
  const label = t('Language: {0}. Change to {1}.', I18n.LANGUAGES.find((language) => language.code === I18n.language)!.name, next.name);
  return (
    <button
      type="button"
      onClick={() => I18n.change(next.code)}
      aria-label={label}
      title={label}
      className="grid h-8 min-w-8 place-items-center rounded-lg border border-line-strong px-1.5 text-[11px] font-bold tracking-wide text-ink uppercase transition-colors hover:bg-raised"
    >
      {I18n.language}
    </button>
  );
}
