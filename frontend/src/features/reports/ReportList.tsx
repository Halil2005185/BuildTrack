import { plural, t, tServer } from '../../i18n';
import { useState } from 'react';
import { getErrorMessage } from '../../api/client';
import { Panel } from '../../components/ui/Panel';
import { useCanWriteReports } from '../../hooks/useCanEdit';
import { useDeleteReport, useReports } from '../../hooks/useReports';
import { useAuthStore } from '../../store/authStore';
import type { Report } from '../../types/report';
import { formatDate } from '../../utils/format';
import { AddPhotosDialog } from './AddPhotosDialog';
import { MAX_PHOTOS } from './PhotoPicker';
import { ReportPhotos } from './ReportPhotos';

const linkClass = 'cursor-pointer border-0 bg-transparent px-0.5 py-1 text-xs text-muted hover:underline disabled:cursor-not-allowed disabled:opacity-50';

// The reports of a project. Authors can delete their own, and add photos.
export function ReportList({ projectId }: { projectId: string }) {
  const userId = useAuthStore((state) => state.user?.id);
  const canWrite = useCanWriteReports();
  const reports = useReports(projectId);
  const deleteReport = useDeleteReport(projectId);
  const [error, setError] = useState('');
  const [addingTo, setAddingTo] = useState<Report | null>(null);

  function removeReport(report: Report) {
    if (!window.confirm(t('Delete the report “{0}”?', report.title))) return;
    setError('');
    deleteReport.mutate(report.id, { onError: (caught) => setError(getErrorMessage(caught)) });
  }

  return (
    <Panel title={t('Project reports')} action={<span className="text-xs text-muted">{plural(reports.data?.length ?? 0, '1 report', '{0} reports')}</span>}>
      {error && <p className="mt-0 mb-3 text-xs text-danger" role="alert">{error}</p>}
      {reports.isPending ? (
        <p className="mt-7 mb-6 text-sm text-muted" role="status">{t('Loading reports…')}</p>
      ) : reports.isError ? (
        <p className="mt-7 mb-6 text-sm text-danger" role="alert">{getErrorMessage(reports.error)}</p>
      ) : reports.data.length === 0 ? (
        <p className="mt-7 mb-6 text-sm text-muted">{t('No reports yet.')}</p>
      ) : (
        <div className="flex flex-col">
          {reports.data.map((report) => (
            <article className="border-b border-line py-3.5 first:pt-0 last:border-0 last:pb-0" key={report.id}>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                <span>{formatDate(report.report_date)}</span>
                <span>{report.author_name ?? t('Unknown author')}</span>
                <span>{tServer(report.stageNameEn)}</span>
                {canWrite && report.author_id === userId && (
                  <span className="ms-auto flex gap-3">
                    {report.photo_ids.length < MAX_PHOTOS && <button className={`${linkClass} hover:text-primary`} onClick={() => setAddingTo(report)}>{t('Add photos')}</button>}
                    <button className={`${linkClass} hover:text-danger`} disabled={deleteReport.isPending} onClick={() => removeReport(report)}>{t('Delete')}</button>
                  </span>
                )}
              </div>
              <h3 className="mt-2 mb-1 text-sm [unicode-bidi:plaintext]">{report.title}</h3>
              <p className="m-0 whitespace-pre-wrap leading-normal text-muted [unicode-bidi:plaintext]">{report.content}</p>
              <ReportPhotos report={report} canDelete={canWrite && report.author_id === userId} />
            </article>
          ))}
        </div>
      )}
      {addingTo && <AddPhotosDialog report={addingTo} onClose={() => setAddingTo(null)} />}
    </Panel>
  );
}
