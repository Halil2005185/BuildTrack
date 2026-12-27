import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useDeleteCost, useStageCosts } from '../../hooks/useStages';
import { t } from '../../i18n';
import { useAuthStore } from '../../store/authStore';
import type { Stage, StageCost } from '../../types/stage';
import { formatCurrency, formatDate } from '../../utils/format';
import { stageName } from '../../utils/stages';

/** Every cost of a stage. A wrong one is deleted here: by who recorded it, or by the company admin. */
export function CostsDialog({ projectId, stage, canEdit, onAdd, onClose }: { projectId: string; stage: Stage; canEdit: boolean; onAdd: () => void; onClose: () => void }) {
  const user = useAuthStore((state) => state.user);
  const costs = useStageCosts(projectId, stage.id);
  const remove = useDeleteCost(projectId);
  const [asking, setAsking] = useState<string | null>(null);   // the cost that is about to be deleted
  const canDelete = (cost: StageCost) => canEdit && (user?.role === 'COMPANY_ADMIN' || cost.created_by === user?.id);

  return (
    <Modal title={t('Costs · {0}', stageName(stage))} onClose={onClose}>
      {costs.isPending ? <LoadingState label={t('Loading the costs…')} />
        : costs.isError ? <ErrorState error={costs.error} onRetry={() => void costs.refetch()} /> : (
          <>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-sm text-muted">{t('Total')}: <strong className="text-primary tabular-nums">{formatCurrency(costs.data.total, 2)}</strong></span>
              {canEdit && <Button size="sm" variant="primary" icon={<Plus size={14} aria-hidden />} onClick={onAdd}>{t('Add cost')}</Button>}
            </div>
            {costs.data.costs.length === 0 && <p className="my-4 text-sm text-muted">{t('No costs recorded on this stage.')}</p>}
            <ul className="m-0 flex max-h-96 list-none flex-col overflow-y-auto p-0">
              {costs.data.costs.map((cost) => (
                <li key={cost.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line py-2.5 text-sm last:border-0">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold tabular-nums">{formatCurrency(cost.amount, 2)}</span>
                    <span className="mt-0.5 block text-xs break-words text-muted">{[formatDate(cost.cost_date), cost.created_by_name, cost.note].filter(Boolean).join(' · ')}</span>
                  </span>
                  {asking === cost.id ? (
                    <span className="flex gap-1.5">
                      <Button size="sm" className="min-h-9" onClick={() => setAsking(null)}>{t('Cancel')}</Button>
                      <Button size="sm" className="min-h-9" variant="danger" disabled={remove.isPending} onClick={() => remove.mutate({ stageId: stage.id, costId: cost.id }, { onSuccess: () => setAsking(null) })}>{remove.isPending ? t('Deleting…') : t('Delete')}</Button>
                    </span>
                  ) : canDelete(cost) && (
                    <Button size="sm" className="min-h-9" variant="danger" aria-label={t('Delete the cost of {0}', formatCurrency(cost.amount, 2))} title={t('Delete')} onClick={() => { remove.reset(); setAsking(cost.id); }}><Trash2 size={14} aria-hidden /></Button>
                  )}
                </li>
              ))}
            </ul>
            {remove.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(remove.error)}</p>}
          </>
        )}
    </Modal>
  );
}
