import { useI18n } from '../../i18n/I18nProvider.js';
import type { FilterId } from '../../lib/categories.js';

interface FilterPillsProps {
  active: FilterId;
  counts: Record<FilterId, number>;
  onChange: (filter: FilterId) => void;
}

export function FilterPills({ active, counts, onChange }: FilterPillsProps) {
  const { t } = useI18n();
  const labels: Record<FilterId, string> = {
    ALL: t('filter.all'),
    OPP: t('filter.opp'),
    L1: t('filter.l1'),
    DEFI: t('filter.defi'),
    MEMES: t('filter.memes'),
  };

  return (
    <div className="flex items-center justify-center gap-gutter-md overflow-x-auto border-b border-border bg-canvas px-gutter-md py-gutter-sm">
      {(Object.keys(labels) as FilterId[]).map((id) => {
        const selected = id === active;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={selected}
            className={`shrink-0 rounded-xs border px-gutter-md py-1 font-mono text-mono-xs transition-state ${
              selected
                ? 'border-primary bg-primary-tint text-on-primary-container'
                : 'border-transparent text-text-secondary hover:text-on-surface'
            }`}
          >
            {labels[id]} {counts[id]}
          </button>
        );
      })}
    </div>
  );
}
