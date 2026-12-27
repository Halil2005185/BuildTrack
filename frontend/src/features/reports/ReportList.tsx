import { plural, t, tServer } from '../../i18n';
import { useState } from 'react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { FilterSelect } from '../../components/list/FilterSelect';
import { Pager } from '../../components/list/Pager';
import { SearchField } from '../../components/list/SearchField';
import { usePageQuery } from '../../hooks/usePageQuery';
import { stageName } from '../../utils/stages';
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
  const { query, change, filtered } = usePageQuery(['from', 'to', 'stage', 'author']);
  const reports = useReports(projectId, query);
  const deleteReport = useDeleteReport(projectId);
  const [error, setError] = useState('');
  const [cleared, setCleared] = useState(0);   // a new search field, without the old text
  const [addingTo, setAddingTo] = useState<Report | null>(null);

  function removeReport(report: Report) {
    if (!window.confirm(t('Delete the report “{0}”?', report.title))) return;
    setError('');
    deleteReport.mutate(report.id, { onError: (caught) => setError(getErrorMessage(caught)) });
  }

  const dateInput = 'h-10 min-w-0 rounded-md border border-line bg-surface px-2 text-sm font-normal text-primary';
  return (
    <Panel title={t('Project reports')} action={<span className="text-xs text-muted">{plural(reports.data?.total ?? 0, '1 report', '{0} reports')}</span>}>
      {error && <p className="mt-0 mb-3 text-xs text-danger" role="alert">{error}</p>}
      {reports.isSuccess && (filtered || reports.data.total > 5) && (
        <div className="mb-4 flex flex-wrap items-end gap-2">
          <SearchField key={cleared} label={t('Search in the reports')} value={query.search} onSearch={(search) => change({ search })} className="sm:flex-[1_1_220px]" />
          <FilterSelect label={t('Stage')} all={t('All stages')} value={query.stage} onChange={(stage) => change({ stage })}
            options={[{ id: 'general', name: t('General') }, ...reports.data.stages.map((stage) => ({ id: stage.id, name: `${stage.building === 'Site' ? t('Site') : stage.building} · ${stageName({ nameEn: stage.name_en, nameAr: stage.name_ar })}` }))]} />
          <FilterSelect label={t('Written by')} all={t('All authors')} value={query.author} onChange={(author) => change({ author })} options={reports.data.authors} />
          <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">{t('From')}<input type="date" className={dateInput} value={query.from ?? ''} max={query.to} onChange={(event) => change({ from: event.target.value })} /></label>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">{t('Until')}<input type="date" className={dateInput} value={query.to ?? ''} min={query.from} onChange={(event) => change({ to: event.target.value })} /></label>
          {filtered && <Button size="sm" className="min-h-10" onClick={() => { setCleared(cleared + 1); change({ search: '', stage: '', author: '', from: '', to: '' }); }}>{t('Clear')}</Button>}
        </div>
      )}
      {reports.isPending ? (
        <p className="mt-7 mb-6 text-sm text-muted" role="status">{t('Loading reports…')}</p>
      ) : reports.isError ? (
        <p className="mt-7 mb-6 text-sm text-danger" role="alert">{getErrorMessage(reports.error)}</p>
      ) : reports.data.reports.length === 0 ? (
        <p className="mt-7 mb-6 text-sm text-muted">{filtered ? t('Nothing matches.') : t('No reports yet.')}</p>
      ) : (
        <div className="flex flex-col">
          {reports.data.reports.map((report) => (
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
      {reports.isSuccess && <Pager query={query} total={reports.data.total} onChange={change} />}
      {addingTo && <AddPhotosDialog report={addingTo} onClose={() => setAddingTo(null)} />}
    </Panel>
  );
}
