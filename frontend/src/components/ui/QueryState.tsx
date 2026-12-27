import { t } from '../../i18n';
import { getErrorMessage } from '../../api/client';
import { Button } from './Button';
import { Panel } from './Panel';

export function LoadingState({ label = t('Loading…') }: { label?: string }) {
  return (
    <Panel>
      <p className="my-6 text-center text-sm text-muted" role="status">{label}</p>
    </Panel>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Panel>
      <div className="grid justify-items-center gap-3 px-3 py-6 text-center" role="alert">
        <p className="m-0 font-bold text-danger">{t('Could not load data')}</p>
        <span className="text-xs text-muted">{getErrorMessage(error)}</span>
        {onRetry && <Button size="sm" onClick={onRetry}>{t('Try again')}</Button>}
      </div>
    </Panel>
  );
}
