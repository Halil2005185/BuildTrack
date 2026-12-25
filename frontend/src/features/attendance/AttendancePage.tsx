import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Printer, QrCode, Trash2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { getErrorMessage } from '../../api/client';
import { useLayout } from '../../app/layoutContext';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PageIntro } from '../../components/ui/PageIntro';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useAttendanceDay, useCreateAttendanceCode, useDeleteAttendance, useMyAttendance } from '../../hooks/useAttendance';
import { useIsEmployee } from '../../hooks/useCanEdit';
import { useProject } from '../../hooks/useProjects';
import type { AttendanceRecord } from '../../types/attendance';
import { formatDate, todayInput } from '../../utils/format';
import { NoProjectState } from '../projects/NoProjectState';
import { ScanButton } from './ScanButton';
import { clock, workedTime } from './times';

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
      <PageIntro eyebrow="ATTENDANCE" title={project.data?.name ?? 'Attendance'} subtitle={project.data?.location || undefined} />
      {content}
    </div>
  );
}

function SiteDay({ projectId, projectName }: { projectId: string; projectName: string }) {
  const [day, setDay] = useState<string>();   // undefined = today
  const attendance = useAttendanceDay(projectId, day);
  const remove = useDeleteAttendance(projectId);
  const [removing, setRemoving] = useState<AttendanceRecord | null>(null);

  if (attendance.isPending) return <LoadingState label="Loading attendance…" />;
  if (attendance.isError) return <ErrorState error={attendance.error} onRetry={() => void attendance.refetch()} />;

  const { today, code, records } = attendance.data;
  const shownDay = day ?? today;
  const open = records.filter((record) => !record.check_out).length;

  return (
    <div className="grid grid-cols-[320px_minmax(0,1fr)] items-start gap-5 max-lg:grid-cols-1">
      <DayCode projectId={projectId} projectName={projectName} today={today} code={code} />
      <div className="flex min-w-0 flex-col gap-5">
        {shownDay === today && <LastScan records={records} />}
        <Panel
          title="Workers"
          description={records.length === 0 ? undefined : `${records.length} came · ${open} ${shownDay === today ? 'still at work' : 'without a check-out'}`}
          action={
            <input type="date" aria-label="Day" value={shownDay} max={today} onChange={(event) => setDay(event.target.value && event.target.value !== today ? event.target.value : undefined)}
              className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-primary" />
          }
        >
          {records.length === 0 ? (
            <p className="my-6 text-sm text-muted">{shownDay === today ? 'Nobody has checked in yet.' : 'Nobody checked in on this day.'}</p>
          ) : (
            <Days records={records} first="WORKER" name={(record) => record.worker_name} today={today} onRemove={setRemoving} />
          )}
        </Panel>
      </div>
      {removing && (
        <ConfirmDialog title="Delete this attendance" isPending={remove.isPending} onClose={() => setRemoving(null)}
          onConfirm={async () => { await remove.mutateAsync(removing.id); setRemoving(null); }}>
          <p>Delete the attendance of <strong>{removing.worker_name}</strong> on {formatDate(removing.day)}? Do this when someone else scanned with this account.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

// The newest scan in big letters, so whoever stands at the entrance can check that it is really this person.
function LastScan({ records }: { records: AttendanceRecord[] }) {
  const scans = records.flatMap((record) => [
    { key: `${record.id}-in`, record, time: record.check_in, text: 'checked in' },
    ...(record.check_out ? [{ key: `${record.id}-out`, record, time: record.check_out, text: 'checked out' }] : []),
  ]);
  const last = scans.sort((a, b) => Date.parse(b.time) - Date.parse(a.time))[0];
  return (
    <section aria-live="polite" aria-label="Last scan" className="rounded-md border border-primary bg-primary px-5 py-4 text-white">
      {last ? (
        <div key={last.key} className="new-scan">
          <p className="m-0 text-3xl font-bold tracking-[-.02em] break-words max-sm:text-2xl">{last.record.worker_name}</p>
          <p className="mt-1 mb-0 text-base text-white/85">{last.text} at {clock(last.time)}</p>
        </div>
      ) : (
        <p className="m-0 text-base text-white/85">The name of each worker appears here when they scan.</p>
      )}
    </section>
  );
}

// Today's QR code: make it, print it, replace it.
function DayCode({ projectId, projectName, today, code }: { projectId: string; projectName: string; today: string; code: string | null }) {
  const createCode = useCreateAttendanceCode(projectId);
  const [replacing, setReplacing] = useState(false);
  const phonesCantOpen = ['localhost', '127.0.0.1'].includes(window.location.hostname);

  if (!code) {
    return (
      <Panel title="QR code of today">
        <p className="mt-0 mb-4 text-sm leading-normal text-muted">Make the code and put it at the entrance. Workers scan it with their phone when they arrive and when they leave.</p>
        <Button variant="primary" icon={<QrCode size={16} aria-hidden />} disabled={createCode.isPending} onClick={() => createCode.mutate()}>
          {createCode.isPending ? 'Creating…' : 'Create QR code'}
        </Button>
        {createCode.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(createCode.error)}</p>}
      </Panel>
    );
  }

  return (
    <Panel title="QR code of today">
      <div className="print-area flex flex-col items-center gap-3 bg-white text-center">
        <QRCodeSVG value={`${window.location.origin}/attendance/${code}`} title="QR code for the attendance of today" size={256} marginSize={2} className="h-auto w-full max-w-[280px]" />
        <div>
          <p className="m-0 text-base font-bold">{projectName}</p>
          <p className="mt-0.5 mb-0 text-sm text-muted">{formatDate(today)}</p>
        </div>
      </div>
      {phonesCantOpen && (
        <p className="mt-4 mb-0 rounded-md bg-warning-light p-3 text-xs leading-normal text-warning" role="note">
          Phones can't open “localhost”. Start the site with “npm run dev:phone” and open its Network address here.
        </p>
      )}
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button size="sm" icon={<Printer size={14} aria-hidden />} onClick={() => window.print()}>Print</Button>
        <Button size="sm" onClick={() => setReplacing(true)}>Replace code</Button>
      </div>
      {replacing && (
        <ConfirmDialog title="Replace the QR code" confirmLabel="Replace" pendingLabel="Replacing…" isPending={createCode.isPending} onClose={() => setReplacing(false)}
          onConfirm={async () => { await createCode.mutateAsync(); setReplacing(false); }}>
          <p>The code that is printed or shown now stops working. The times already recorded are kept.</p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}

function MyDays({ projectId }: { projectId: string }) {
  const mine = useMyAttendance(projectId);
  if (mine.isPending) return <LoadingState label="Loading your attendance…" />;
  if (mine.isError) return <ErrorState error={mine.error} onRetry={() => void mine.refetch()} />;
  return (
    <Panel title="My attendance" description="Scan the QR code at the site entrance when you arrive and when you leave.">
      <div className="mb-4"><ScanButton /></div>
      {mine.data.length === 0
        ? <p className="my-6 text-sm text-muted">You have not checked in on this project yet.</p>
        : <Days records={mine.data} first="DAY" name={(record) => formatDate(record.day)} today={todayInput()} />}
    </Panel>
  );
}

function Days({ records, first, name, today, onRemove }: { records: AttendanceRecord[]; first: string; name: (record: AttendanceRecord) => string; today: string; onRemove?: (record: AttendanceRecord) => void }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={`w-full ${onRemove ? 'min-w-[440px]' : ''} border-collapse text-sm text-primary [&_td]:border-b [&_td]:border-line [&_td]:px-1.5 [&_td]:py-3 [&_th]:border-b [&_th]:border-line [&_th]:px-1.5 [&_th]:py-2 [&_th]:text-left [&_th]:text-[10px] [&_th]:tracking-[.08em] [&_th]:text-muted`}>
        <thead><tr><th>{first}</th><th>CHECK-IN</th><th>CHECK-OUT</th><th>WORKED</th>{onRemove && <th aria-label="Actions" />}</tr></thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              <td className="font-semibold">{name(record)}</td>
              <td className="font-mono tabular-nums">{clock(record.check_in)}</td>
              <td className="font-mono tabular-nums">{record.check_out ? clock(record.check_out) : '—'}</td>
              <td className="whitespace-nowrap tabular-nums">{workedTime(record) ?? <span className="text-warning">{record.day === today ? 'At work' : 'No check-out'}</span>}</td>
              {onRemove && (
                <td className="text-right">
                  <Button size="sm" variant="danger" aria-label={`Delete the attendance of ${record.worker_name}`} title="Delete" onClick={() => onRemove(record)}><Trash2 size={14} aria-hidden /></Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
