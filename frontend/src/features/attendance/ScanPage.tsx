import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { viewPath } from '../../app/paths';
import { Button } from '../../components/ui/Button';
import { useRecordAttendance, useScannedCode } from '../../hooks/useAttendance';
import { useIsEmployee } from '../../hooks/useCanEdit';
import { useAuthStore } from '../../store/authStore';
import { clock, delays, duration, workedTime } from './times';

// The page a worker's phone opens after scanning the QR code: first scan = check in, second scan = check out.
export function ScanPage() {
  const { code = '' } = useParams();
  const isEmployee = useIsEmployee();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
      <div className="text-lg leading-none font-extrabold tracking-[-.035em] text-primary">SITEBOARD</div>
      {isEmployee ? <Scanned code={code} /> : (
        <Card title="Only for employees">
          <p className="m-0 text-sm text-muted">Attendance is recorded with an employee account. <Link to="/" className="font-semibold text-blue">Go to the projects</Link></p>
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

function Scanned({ code }: { code: string }) {
  const name = useAuthStore((state) => state.user?.name);
  const scanned = useScannedCode(code);
  const record = useRecordAttendance(code);

  if (scanned.isPending) return <Card title="Attendance"><p className="m-0 text-sm text-muted" role="status">Reading the code…</p></Card>;
  if (scanned.isError) return <Card title="Could not read the code"><p className="m-0 text-sm text-danger" role="alert">{getErrorMessage(scanned.error)}</p></Card>;

  // After pressing the button, show what was saved.
  const saved = record.data;
  const { projectId, projectName, record: today } = saved ?? scanned.data;
  const history = <Link to={viewPath('attendance', projectId)} className="text-sm font-semibold text-blue">My attendance</Link>;

  if (today?.check_out) {
    return (
      <Card eyebrow={projectName} title="Checked out">
        <Done>{clock(today.check_in, today.time_zone)} to {clock(today.check_out, today.time_zone)} · {workedTime(today)}</Done>
        {delays(today) && <p className="m-0 text-sm font-semibold text-danger">{delays(today)}</p>}
        {history}
      </Card>
    );
  }
  if (saved && today) {
    return (
      <Card eyebrow={projectName} title="Checked in">
        <Done>Your work started at {clock(today.check_in, today.time_zone)}.</Done>
        {today.late_minutes > 0 && <p className="m-0 text-sm font-semibold text-danger">You are {duration(today.late_minutes)} late.</p>}
        <p className="m-0 text-sm text-muted">Scan the code again when you leave.</p>
        {history}
      </Card>
    );
  }

  const action = today ? 'out' : 'in';
  return (
    <Card eyebrow={projectName} title={`Hi ${name}`}>
      <p className="m-0 text-sm text-muted">{today ? `You checked in at ${clock(today.check_in, today.time_zone)}. Are you leaving now?` : 'Press the button to start your work day.'}</p>
      <Button variant="primary" className="min-h-14 w-full !text-lg" disabled={record.isPending} onClick={() => record.mutate(action)}>
        {record.isPending ? 'Saving…' : today ? 'Check out' : 'Check in'}
      </Button>
      {record.isError && <p className="m-0 text-sm text-danger" role="alert">{getErrorMessage(record.error)}</p>}
    </Card>
  );
}

function Done({ children }: { children: ReactNode }) {
  return <p className="m-0 flex items-center gap-2 text-base font-semibold" role="status"><CircleCheck size={22} className="shrink-0 text-success" aria-hidden />{children}</p>;
}
