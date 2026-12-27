import { useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { numberLocale, t } from '../../i18n';
import { PAGE_SIZES, type PageQuery } from '../../types/page';
import { Button } from '../ui/Button';

const number = (value: number) => value.toLocaleString(numberLocale);

/** Under a list: "21–40 of 5,000", the pages, and how many are on one page. */
export function Pager({ query, total, onChange }: { query: PageQuery; total: number; onChange: (changes: Partial<PageQuery>) => void }) {
  const { page, size } = query;
  const last = Math.max(1, Math.ceil(total / size));

  // The last one of the last page was deleted, or the address has a page that is not there.
  useEffect(() => {
    if (page > last) onChange({ page: last });
  });

  if (total <= PAGE_SIZES[0]) return null;
  return (
    <nav aria-label={t('Pages')} className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
      <span className="tabular-nums" aria-live="polite">{t('{0}–{1} of {2}', number((page - 1) * size + 1), number(Math.min(page * size, total)), number(total))}</span>
      <label className="flex items-center gap-2">
        {t('Rows')}
        <select value={size} onChange={(event) => onChange({ size: Number(event.target.value) })} className="h-8 cursor-pointer rounded-md border border-line bg-surface px-1.5 text-xs text-primary">
          {PAGE_SIZES.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
        </select>
      </label>
      <div className="ms-auto flex items-center gap-2">
        <Button size="sm" className="min-h-9 min-w-9" aria-label={t('Page before')} disabled={page <= 1} onClick={() => onChange({ page: page - 1 })}><ChevronLeft size={16} className="rtl:-scale-x-100" aria-hidden /></Button>
        <span className="tabular-nums">{t('Page {0} of {1}', number(page), number(last))}</span>
        <Button size="sm" className="min-h-9 min-w-9" aria-label={t('Next page')} disabled={page >= last} onClick={() => onChange({ page: page + 1 })}><ChevronRight size={16} className="rtl:-scale-x-100" aria-hidden /></Button>
      </div>
    </nav>
  );
}
