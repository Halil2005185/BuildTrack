import { t } from '../../i18n';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { viewPath } from '../../app/paths';
import { Button } from '../../components/ui/Button';
import { useRecordAttendance, useScannedCode } from '../../hooks/useAttendance';
import { useIsEmployee } from '../../hooks/useCanEdit';
import type { AttendanceRecord } from '../../types/attendance';
import { useAuthStore } from '../../store/authStore';
import { breaks, clock, delays, duration, workedTime } from './times';

// The page a worker's phone opens after scanning the QR code: first scan = check in, second scan = check out.
export function ScanPage() {
  const { code = '' } = useParams();
  const isEmployee = useIsEmployee();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
      <div className="text-lg leading-none font-extrabold tracking-[-.035em] text-primary">SITEBOARD</div>
      {isEmployee ? <Scanned code={code} /> : (
        <Card title={t('Only for employees')}>
          <p className="m-0 text-sm text-muted">{t('Attendance is recorded with an employee account.')}{' '}<Link to="/" className="font-semibold text-blue">{t('Go to the projects')}</Link></p>
        </Card>
      )}
    </main>
  );
}

function Card({ title, eyebrow, children }: { title: string; eyebrow?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-6 text-primary">
      <div>
        {eyebrow && <p className="mt-0 mb-1 text-sm text-muted">{eyebrow}</p>}
        <h1 className="m-0 text-2xl font-bold tracking-[-.02em]">{title}</h1>
      </div>
      {children}
    </section>
  );
}

const lastStart = (record: AttendanceRecord) => record.periods[record.periods.length - 1].check_in;

function Scanned({ code }: { code: string }) {
  const name = useAuthStore((state) => state.user?.name);
  const scanned = useScannedCode(code);
  const record = useRecordAttendance(code);

  if (scanned.isPending) return <Card title={t('Attendance')}><p className="m-0 text-sm text-muted" role="status">{t('Reading the code…')}</p></Card>;
  if (scanned.isError) return <Card title={t('Could not read the code')}><p className="m-0 text-sm text-danger" role="alert">{getErrorMessage(scanned.error)}</p></Card>;

  // After pressing the button, show what was saved.
  const saved = record.data;
  const { projectId, projectName, record: today } = saved ?? scanned.data;
  const history = <Link to={viewPath('attendance', projectId)} className="text-sm font-semibold text-blue">{t('My attendance')}</Link>;

  if (today?.check_out) {
    return (
      <Card eyebrow={projectName} title={t('Checked out')}>
        <Done>{breaks(today) ? <span dir="ltr">{breaks(today)}</span> : t('{0} to {1}', clock(today.check_in, today.time_zone), clock(today.check_out, today.time_zone))} · {workedTime(today)}</Done>
        {delays(today) && <p className="m-0 text-sm font-semibold text-danger">{delays(today)}</p>}
        {/* Not right after checking out: it could be pressed by mistake. */}
        {!saved && (
          <>
            <p className="m-0 text-sm text-muted">{t('Are you back? Then check in again. The time between is not counted as work.')}</p>
            <Button variant="primary" className="min-h-14 w-full !text-lg" disabled={record.isPending} onClick={() => record.mutate('in')}>{record.isPending ? t('Saving…') : t('Check in again')}</Button>
            {record.isError && <p className="m-0 text-sm text-danger" role="alert">{getErrorMessage(record.error)}</p>}
          </>
        )}
        {history}
      </Card>
    );
  }
  if (saved && today) {
    return (
      <Card eyebrow={projectName} title={t('Checked in')}>
        <Done>{t('Your work started at {0}.', clock(lastStart(today), today.time_zone))}</Done>
        {today.late_minutes > 0 && today.periods.length === 1 && <p className="m-0 text-sm font-semibold text-danger">{t('You are {0} late.', duration(today.late_minutes))}</p>}
        <p className="m-0 text-sm text-muted">{t('Scan the code again when you leave.')}</p>
        {history}
      </Card>
    );
  }

  const action = today ? 'out' : 'in';
  return (
    <Card eyebrow={projectName} title={t('Hi {0}', name)}>
      <p className="m-0 text-sm text-muted">{today ? t('You checked in at {0}. Are you leaving now?', clock(lastStart(today), today.time_zone)) : t('Press the button to start your work day.')}</p>
      <Button variant="primary" className="min-h-14 w-full !text-lg" disabled={record.isPending} onClick={() => record.mutate(action)}>
        {record.isPending ? t('Saving…') : today ? t('Check out') : t('Check in')}
      </Button>
      {record.isError && <p className="m-0 text-sm text-danger" role="alert">{getErrorMessage(record.error)}</p>}
    </Card>
  );
}

function Done({ children }: { children: ReactNode }) {
  return <p className="m-0 flex items-center gap-2 text-base font-semibold" role="status"><CircleCheck size={22} className="shrink-0 text-success" aria-hidden />{children}</p>;
}
