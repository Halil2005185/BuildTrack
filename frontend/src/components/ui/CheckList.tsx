import { t } from '../../i18n';
import { useState } from 'react';
import { useFirstRows } from '../../hooks/useFirstRows';

interface CheckListProps {
  label: string;
  items: { id: string; name: string; note?: string }[];
  chosen: ReadonlySet<string>;
  onChange: (chosen: ReadonlySet<string>) => void;
  empty: string;
}

/** Tick some of many: with a search and "All" for long lists. */
export function CheckList({ label, items, chosen, onChange, empty }: CheckListProps) {
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  const shown = items.filter((item) => item.name.toLowerCase().includes(wanted));
  const { first, more } = useFirstRows(shown);

  function choose(ids: string[], on: boolean) {
    const next = new Set(chosen);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    onChange(next);
  }

  if (items.length === 0) return <p className="m-0 text-sm text-muted">{empty}</p>;
  const all = shown.length > 0 && shown.every((item) => chosen.has(item.id));
  const row = 'flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm text-primary hover:bg-surface-subtle';
  const box = 'size-4 shrink-0 accent-brand';
  return (
    <fieldset className="m-0 min-w-0 rounded-md border border-line p-0">
      <legend className="sr-only">{label}</legend>
      {items.length > 6 && (
        <input type="search" aria-label={t('Search by name')} placeholder={t('Search by name')} value={search} onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
          className="h-11 w-full rounded-t-md border-0 border-b border-line bg-surface px-3 text-sm text-primary max-sm:text-base" />
      )}
      <label className={`${row} border-b border-line bg-surface-subtle font-semibold`}>
        <input type="checkbox" className={box} checked={all} onChange={(event) => choose(shown.map((item) => item.id), event.target.checked)} />
        <span>{t('All')}</span>
        <span className="ms-auto text-xs font-normal text-muted">{t('{0} of {1} selected', chosen.size, items.length)}</span>
      </label>
      <div className="max-h-64 overflow-y-auto">
        {first.map((item) => (
          <label key={item.id} className={row}>
            <input type="checkbox" className={box} checked={chosen.has(item.id)} onChange={(event) => choose([item.id], event.target.checked)} />
            <span className="min-w-0 break-words">{item.name}</span>
            {item.note && <span className="ms-auto text-xs text-muted">{item.note}</span>}
          </label>
        ))}
        {more}
        {shown.length === 0 && <p className="m-0 p-3 text-sm text-muted">{t('Nothing matches.')}</p>}
      </div>
    </fieldset>
  );
}
