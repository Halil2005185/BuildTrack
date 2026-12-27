import { t } from '../../i18n';
import { Rich } from '../../i18n/rich';
import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FileText, Trash2, Upload } from 'lucide-react';
import { useLayout } from '../../app/layoutContext';
import { getErrorMessage } from '../../api/client';
import { getPlanLink } from '../../api/plans';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PageIntro } from '../../components/ui/PageIntro';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useCanEdit } from '../../hooks/useCanEdit';
import { useDeletePlan, usePlans } from '../../hooks/usePlans';
import { useProject } from '../../hooks/useProjects';
import type { Plan } from '../../types/plan';
import { formatDate } from '../../utils/format';
import { NoProjectState } from '../projects/NoProjectState';
import { UploadPlanDialog } from './UploadPlanDialog';

const size = (bytes: number) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// PDF plans of a project. Everyone on the project opens them, also on a phone.
export function PlansPage() {
  const { projectId } = useParams();
  const { openCreateProject } = useLayout();
  const project = useProject(projectId);
  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro eyebrow={t('PLANS')} title={project.data?.name ?? t('Plans')} subtitle={project.data?.location || undefined} />
      {projectId ? <Plans key={projectId} projectId={projectId} /> : <NoProjectState onCreate={openCreateProject} />}
    </div>
  );
}

function Plans({ projectId }: { projectId: string }) {
  const canEdit = useCanEdit();
  const plans = usePlans(projectId);
  const remove = useDeletePlan(projectId);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [removing, setRemoving] = useState<Plan | null>(null);
  const [error, setError] = useState('');

  async function open(plan: Plan) {
    setError('');
    // The tab is opened before asking the server: phones block one that opens later.
    const tab = window.open('', '_blank');
    try {
      const link = await getPlanLink(projectId, plan.id);
      (tab ?? window).location.assign(link);
    } catch (caught) {
      tab?.close();
      setError(getErrorMessage(caught));
    }
  }

  function choose(chosen: File) {
    setError('');
    if (chosen.name.toLowerCase().endsWith('.pdf')) setFile(chosen);
    else setError(t('Choose a PDF file. From AutoCAD or Revit, export the drawing as PDF first.'));
  }

  if (plans.isPending) return <LoadingState label={t('Loading plans…')} />;
  if (plans.isError) return <ErrorState error={plans.error} onRetry={() => void plans.refetch()} />;
  return (
    <Panel title={t('Plans')} description={t('PDF drawings. They open on a phone too.')}
      action={canEdit && (
        <>
          <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" aria-label={t('PDF file')}
            onChange={(event) => { const chosen = event.target.files?.[0]; event.target.value = ''; if (chosen) choose(chosen); }} />
          <Button variant="primary" size="sm" icon={<Upload size={14} aria-hidden />} onClick={() => input.current?.click()}>{t('Add plan')}</Button>
        </>
      )}>
      {error && <p className="mt-0 mb-3 text-sm text-danger" role="alert">{error}</p>}
      {plans.data.length === 0 ? (
        <p className="my-6 text-sm text-muted">{canEdit ? t('No plans yet. Add the floor plans, electrical drawings or any other PDF.') : t('No plans yet.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {plans.data.map((plan) => (
            <li key={plan.id} className="flex items-center gap-2 border-b border-line last:border-0">
              <button type="button" onClick={() => void open(plan)} className="flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md border-0 bg-transparent px-2 py-2.5 text-start text-primary hover:bg-surface-subtle">
                <FileText size={24} className="shrink-0 text-muted" aria-hidden />
                <span className="min-w-0">
                  <span dir="auto" className="block text-sm font-semibold break-words">{plan.name}</span>
                  <span className="mt-0.5 block text-xs text-muted">{size(plan.size)} · {formatDate(plan.created_at)}{plan.uploaded_by_name && ` · ${plan.uploaded_by_name}`}</span>
                </span>
              </button>
              {canEdit && <Button size="sm" variant="danger" aria-label={t('Delete {0}', plan.name)} title={t('Delete')} onClick={() => setRemoving(plan)}><Trash2 size={14} aria-hidden /></Button>}
            </li>
          ))}
        </ul>
      )}
      {file && <UploadPlanDialog projectId={projectId} file={file} onClose={() => setFile(null)} />}
      {removing && (
        <ConfirmDialog title={t('Delete plan')} isPending={remove.isPending} onClose={() => setRemoving(null)}
          onConfirm={async () => { await remove.mutateAsync(removing.id); setRemoving(null); }}>
          <p><Rich text="Delete the plan {0}? This cannot be undone." values={[<strong>{removing.name}</strong>]} /></p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}
