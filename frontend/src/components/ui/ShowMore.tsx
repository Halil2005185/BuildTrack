import { t } from '../../i18n';
import { Button } from './Button';

export function ShowMore({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  if (shown >= total) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 p-3 text-xs text-muted">
      <span>{t('Showing {0} of {1}', shown, total)}</span>
      <Button size="sm" onClick={onMore}>{t('Show more')}</Button>
    </div>
  );
}
