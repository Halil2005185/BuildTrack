import { t } from '../../i18n';
import { useParams } from 'react-router-dom';
import { useLayout } from '../../app/layoutContext';
import { PageIntro } from '../../components/ui/PageIntro';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { Pager } from '../../components/list/Pager';
import { usePageQuery } from '../../hooks/usePageQuery';
import { useMyAttendance } from '../../hooks/useAttendance';
import { useIsEmployee } from '../../hooks/useCanEdit';
import { useProject } from '../../hooks/useProjects';
import { formatDate, todayInput } from '../../utils/format';
import { NoProjectState } from '../projects/NoProjectState';
import { ScanButton } from './ScanButton';
import { SiteDay } from './SiteDay';
import { breaks, clock, delays, tableClass, workedTime } from './times';

// Engineers and company admins make the QR code of the day and see who came; employees see their own days.
export function AttendancePage() {
  const { projectId } = useParams();
  const { openCreateProject } = useLayout();
  const isEmployee = useIsEmployee();
  const project = useProject(projectId);

  let content;
  if (!projectId) content = <NoProjectState onCreate={openCreateProject} />;
  else if (isEmployee) content = <MyDays projectId={projectId} />;
  else content = <SiteDay key={projectId} projectId={projectId} projectName={project.data?.name ?? ''} />;

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro eyebrow={t('ATTENDANCE')} title={project.data?.name ?? t('Attendance')} subtitle={project.data?.location || undefined} />
      {content}
    </div>
  );
}

function MyDays({ projectId }: { projectId: string }) {
  const { query, change } = usePageQuery();
  const mine = useMyAttendance(projectId, query);
  if (mine.isPending) return <LoadingState label={t('Loading your attendance…')} />;
  if (mine.isError) return <ErrorState error={mine.error} onRetry={() => void mine.refetch()} />;
  return (
    <Panel title={t('My attendance')} description={t('Scan the QR code at the site entrance when you arrive and when you leave.')}>
      <div className="mb-4"><ScanButton /></div>
      {mine.data.total === 0 ? (
        <p className="my-6 text-sm text-muted">{t('You have not checked in on this project yet.')}</p>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className={tableClass}>
            <thead><tr><th>{t('DAY')}</th><th>{t('CHECK-IN')}</th><th>{t('CHECK-OUT')}</th><th>{t('WORKED')}</th></tr></thead>
            <tbody>
              {mine.data.records.map((record) => (
                <tr key={record.id}>
                  <td className="font-semibold">{formatDate(record.day)}{delays(record) && <span className="block text-xs font-normal text-danger">{delays(record)}</span>}{breaks(record) && <span className="block font-mono text-xs font-normal tabular-nums text-muted" dir="ltr">{breaks(record)}</span>}</td>
                  <td className="font-mono tabular-nums">{clock(record.check_in, record.time_zone)}</td>
                  <td className="font-mono tabular-nums">{record.check_out ? clock(record.check_out, record.time_zone) : '—'}</td>
                  <td className="whitespace-nowrap tabular-nums">{workedTime(record) ?? (record.day === todayInput(record.time_zone) ? t('At work') : <span className="text-warning">{t('No check-out')}</span>)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager query={query} total={mine.data.total} onChange={change} />
    </Panel>
  );
}
