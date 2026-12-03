import { useI18n } from './I18nProvider.js';
import type { Language } from './translations.js';

const FLAGS: Record<Language, { flag: string; label: string }> = {
  es: { flag: '🇪🇸', label: 'ESP' },
  en: { flag: '🇺🇸', label: 'ENG' },
};

export function LanguageSwitcher() {
  const { language, setLanguage } = useI18n();

  return (
    <div className="inline-flex items-center rounded-xs border border-border bg-surface p-0.5" role="group" aria-label="Language">
      {(Object.keys(FLAGS) as Language[]).map((lang) => {
        const active = language === lang;
        const { flag, label } = FLAGS[lang];
        return (
          <button
            key={lang}
            type="button"
            onClick={() => setLanguage(lang)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 font-mono text-mono-xs transition-state ${
              active
                ? 'bg-primary-tint text-on-primary-container border border-primary/40'
                : 'text-text-secondary hover:text-on-surface border border-transparent'
            }`}
          >
            <span aria-hidden="true" className="text-[12px] leading-none">{flag}</span>
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
