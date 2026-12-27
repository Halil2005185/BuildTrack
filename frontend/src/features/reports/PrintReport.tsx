import { Rich } from '../../i18n/rich';
import { t, tServer } from '../../i18n';
import { stageName } from '../../utils/stages';
import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useIsFetching } from '@tanstack/react-query';
import { ArrowLeft, Printer } from 'lucide-react';
import { canOpenView, viewPath } from '../../app/paths';
import { Button } from '../../components/ui/Button';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useProject, useProjectHealth } from '../../hooks/useProjects';
import { useReportsBetween } from '../../hooks/useReports';
import { useStages } from '../../hooks/useStages';
import { useAuthStore } from '../../store/authStore';
import { siteSize } from '../../utils/floors';
import { formatCurrency, formatDate, todayInput } from '../../utils/format';
import { ReportPhoto } from './ReportPhotos';

const daysBefore = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

const cell = '[&_td]:border-b [&_td]:border-line [&_td]:py-1.5 [&_td]:pe-3 [&_th]:border-b [&_th]:border-primary [&_th]:py-1.5 [&_th]:pe-3 [&_th]:text-start [&_th]:text-xs';
const title = 'mt-8 mb-3 text-lg font-bold break-after-avoid';
const inputClass = 'h-10 rounded-md border border-line bg-surface px-3 text-sm text-primary';

// The project as pages for the client. The browser saves them as PDF, so Arabic and Turkish are always written right.
export function PrintReport() {
  const { projectId = '' } = useParams();
  const role = useAuthStore((state) => state.user?.role);
  return canOpenView('management', role) ? <Pages projectId={projectId} /> : <Navigate to={viewPath('reports', projectId)} replace />;
}

function Pages({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const company = useAuthStore((state) => state.user?.company_name);
  const project = useProject(projectId);
  const stages = useStages(projectId);
  const health = useProjectHealth(projectId);
  const loading = useIsFetching({ queryKey: ['projects', projectId] }) > 0;
  const today = todayInput(project.data?.time_zone);
  const [chosenFrom, setFrom] = useState('');
  const [chosenTo, setTo] = useState('');
  const to = chosenTo || today;
  const from = chosenFrom || daysBefore(today, 30);
  const reports = useReportsBetween(projectId, from, to);
  const [costs, setCosts] = useState(false);
  const [photos, setPhotos] = useState(true);
  const name = project.data?.name;

  // The browser uses the title of the page as the name of the PDF.
  useEffect(() => {
    if (!name) return;
    const before = document.title;
    document.title = t('{0} - Progress report {1}', name, to);
    return () => { document.title = before; };
  }, [name, to]);

  const failed = [project, stages, reports].find((query) => query.isError);
  if (failed) return <div className="p-6"><ErrorState error={failed.error} onRetry={() => void failed.refetch()} /></div>;
  if (!project.data || !stages.data || !reports.data) return <div className="p-6"><LoadingState label={t('Preparing the report…')} /></div>;

  const { summary, stages: list } = stages.data;
  const forecast = health.data?.forecast;
  const shown = [...reports.data].sort((a, b) => a.report_date.localeCompare(b.report_date));
  const groups = [...new Set(list.map((stage) => stage.building_name))].map((building) => ({ building, stages: list.filter((stage) => stage.building_name === building) }));

  async function print() {
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));   // a photo that is not ready would be an empty box
    window.print();
  }

  return (
    <div className="min-h-screen bg-page pb-16 print:bg-white print:pb-0">
      <div className="sticky top-0 z-10 border-b border-line bg-surface print:hidden">
        <div className="mx-auto flex max-w-[820px] flex-wrap items-end gap-3 px-4 py-3">
          <Button icon={<ArrowLeft size={16} className="rtl:-scale-x-100" aria-hidden />} onClick={() => navigate(viewPath('reports', projectId))}>{t('Back')}</Button>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">{t('Reports from')}<input type="date" required max={to} value={from} onChange={(event) => event.target.value && setFrom(event.target.value)} className={inputClass} /></label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">{t('to')}<input type="date" required min={from} max={today} value={to} onChange={(event) => event.target.value && setTo(event.target.value)} className={inputClass} /></label>
          <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={photos} onChange={(event) => setPhotos(event.target.checked)} />{t('Photos')}</label>
          <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={costs} onChange={(event) => setCosts(event.target.checked)} />{t('Costs')}</label>
          <Button variant="primary" className="ms-auto max-sm:ms-0 max-sm:w-full" icon={<Printer size={16} aria-hidden />} disabled={loading} onClick={() => void print()}>{loading ? t('Loading…') : t('Save as PDF')}</Button>
          <p className="m-0 w-full text-xs text-muted">{t('In the window that opens, choose “Save as PDF” as the printer.')}</p>
        </div>
      </div>

      <main className="mx-auto mt-6 max-w-[820px] bg-white p-12 text-sm leading-normal text-primary shadow-sm max-sm:mt-0 max-sm:p-5 print:mt-0 print:max-w-none print:p-0 print:shadow-none">
        <header className="border-b-4 border-brand pb-5">
          <p className="m-0 text-base font-bold">{company}</p>
          <h1 className="mt-5 mb-1 text-3xl leading-tight font-bold tracking-[-.02em]" dir="auto">{project.data.name}</h1>
          <p className="m-0 text-base text-muted">{t('Progress report, {0}', formatDate(to))}</p>
        </header>

        <table className={`mt-5 w-full border-collapse ${cell}`}>
          <tbody>
            {[
              [t('Location'), project.data.location || '—'],
              [t('Client'), project.data.client || '—'],
              [t('Size'), siteSize(project.data)],
              [t('Planned dates'), t('{0} to {1}', formatDate(project.data.start_date), formatDate(project.data.end_date))],
              ...(forecast?.forecastFinish ? [[t('Expected finish'), `${formatDate(forecast.forecastFinish)}${(forecast.slipDays ?? 0) > 0 ? t(' ({0} days late)', forecast.slipDays) : ''}`]] : []),
            ].map(([label, value]) => <tr key={label}><td className="w-44 text-muted">{label}</td><td className="font-semibold" dir="auto">{value}</td></tr>)}
          </tbody>
        </table>

        <h2 className={title}>{t('Progress')}</h2>
        <div className="break-inside-avoid">
          <p className="m-0 text-base"><Rich text="{0} done. Planned by today: {1}%." values={[<strong className="text-3xl tabular-nums">{Math.round(summary.overallProgress)}%</strong>, Math.round(summary.plannedProgress)]} /></p>
          <div className="mt-2 h-3 border border-line bg-page [print-color-adjust:exact]"><div className="h-full bg-brand" style={{ width: `${Math.min(100, summary.overallProgress)}%` }} /></div>
        </div>

        {costs && (
          <div className="break-inside-avoid">
            <h2 className={title}>{t('Costs')}</h2>
            <table className={`w-full border-collapse ${cell}`}>
              <tbody>
                <tr><td className="w-44 text-muted">{t('Budget')}</td><td className="font-semibold tabular-nums">{formatCurrency(summary.budget)}</td></tr>
                <tr><td className="text-muted">{t('Spent')}</td><td className="font-semibold tabular-nums">{formatCurrency(summary.spent)}</td></tr>
                {forecast && forecast.forecastCost !== null && <tr><td className="text-muted">{t('Expected cost')}</td><td className="font-semibold tabular-nums">{formatCurrency(forecast.forecastCost)}</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {groups.map(({ building, stages: rows }) => (
          <div key={building ?? 'site'}>
            <h2 className={title} dir="auto">{building ?? t('Site works')}</h2>
            <table className={`w-full border-collapse ${cell} [&_tr]:break-inside-avoid`}>
              <thead><tr><th>{t('Stage')}</th><th className="w-24 !text-end">{t('Done')}</th><th className="w-24 !text-end">{t('Planned')}</th>{costs && <th className="w-32 !text-end">{t('Spent')}</th>}</tr></thead>
              <tbody>
                {rows.map((stage) => (
                  <tr key={stage.id}><td>{stageName(stage)}</td><td className="text-end font-semibold tabular-nums">{Math.round(stage.progress)}%</td><td className="text-end tabular-nums">{Math.round(stage.planned)}%</td>{costs && <td className="text-end tabular-nums">{formatCurrency(stage.spent)}</td>}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

        <h2 className={title}>{t('Site reports, {0} to {1}', formatDate(from), formatDate(to))}</h2>
        {shown.length === 0 && <p className="m-0 text-muted">{t('No reports in this time.')}</p>}
        {shown.map((report) => (
          <article key={report.id} className="border-b border-line py-4 first:pt-0 last:border-0">
            <div className="break-inside-avoid break-after-avoid">
              <p className="m-0 text-xs text-muted">{formatDate(report.report_date)} · {report.author_name ?? t('Unknown author')} · {tServer(report.stageNameEn)}</p>
              <h3 className="mt-1 mb-1 text-base font-bold" dir="auto">{report.title}</h3>
            </div>
            <p className="m-0 whitespace-pre-wrap break-words [unicode-bidi:plaintext]">{report.content}</p>
            {photos && report.photo_ids.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                {report.photo_ids.map((id, i) => <ReportPhoto key={id} report={report} photoId={id} alt={t('{0}, photo {1}', report.title, i + 1)} now className="aspect-[4/3] w-full break-inside-avoid border border-line object-contain" />)}
              </div>
            )}
          </article>
        ))}
      </main>
    </div>
  );
}
