import { t } from '../../i18n';
import { Rich } from '../../i18n/rich';
import { useState } from 'react';
import { Pencil, Trash2, Users } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useAttendanceDay, useDeleteAttendance } from '../../hooks/useAttendance';
import type { AttendanceRecord } from '../../types/attendance';
import { formatDate } from '../../utils/format';
import { ByHandDialog } from './ByHandDialog';
import { DayCode } from './DayCode';
import { EmployeesDialog } from './EmployeesDialog';
import { LastScan } from './LastScan';
import { clock, delays, tableClass, workedTime } from './times';
import { WorkHours } from './WorkHours';

/** One line of the list: an employee, with their attendance if they came. */
interface Row {
  key: string;
  userId: string | null;
  name: string;
  record?: AttendanceRecord;
}

const filters = {
  all: { label: t('All'), keep: () => true },
  came: { label: t('Came'), keep: (row: Row) => !!row.record },
  late: { label: t('Late'), keep: (row: Row) => !!row.record && row.record.late_minutes > 0 },
  absent: { label: t('Not here'), keep: (row: Row) => !row.record },
};
type Filter = keyof typeof filters;

// One day of a site, for the engineer and the company admin: the QR code, who came and who did not.
export function SiteDay({ projectId, projectName }: { projectId: string; projectName: string }) {
  const [day, setDay] = useState<string>();   // undefined = today
  const attendance = useAttendanceDay(projectId, day);
  const remove = useDeleteAttendance(projectId);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());   // user ids
  const [editing, setEditing] = useState<Row[] | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [removing, setRemoving] = useState<AttendanceRecord | null>(null);

  if (attendance.isPending) return <LoadingState label={t('Loading attendance…')} />;
  if (attendance.isError) return <ErrorState error={attendance.error} onRetry={() => void attendance.refetch()} />;

  const { today, code, workers, records, workStart, workEnd } = attendance.data;
  const shownDay = day ?? today;
  const isToday = shownDay === today;

  // Everyone who came first, then the others. Records of deleted accounts are kept too.
  const came = new Set(records.map((record) => record.user_id));
  const rows: Row[] = [
    ...records.map((record) => ({ key: record.id, userId: record.user_id, name: record.worker_name, record })),
    ...workers.filter((worker) => !came.has(worker.id)).map((worker) => ({ key: worker.id, userId: worker.id, name: worker.name })),
  ];
  const wanted = search.trim().toLowerCase();
  const shown = rows.filter((row) => filters[filter].keep(row) && row.name.toLowerCase().includes(wanted));
  const canChoose = shown.filter((row) => row.userId);
  const allChosen = canChoose.length > 0 && canChoose.every((row) => chosen.has(row.userId!));
  const chosenRows = rows.filter((row) => row.userId && chosen.has(row.userId));

  function choose(list: Row[], on: boolean) {
    const next = new Set(chosen);
    for (const row of list) if (row.userId) { if (on) next.add(row.userId); else next.delete(row.userId); }
    setChosen(next);
  }

  return (
    <div className="grid grid-cols-[320px_minmax(0,1fr)] items-start gap-5 max-lg:grid-cols-1">
      <div className="flex flex-col gap-5">
        <DayCode projectId={projectId} projectName={projectName} today={today} code={code} />
        <WorkHours key={`${workStart}-${workEnd}`} projectId={projectId} workStart={workStart} workEnd={workEnd} />
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        {isToday && <LastScan records={records} />}
        <Panel
          title={t('Employees')}
          description={t('{0} of {1} came', records.length, rows.length)}
          action={
            <div className="flex flex-wrap justify-end gap-2">
              <Button icon={<Users size={16} aria-hidden />} onClick={() => setChoosing(true)}>{t('Choose employees')}</Button>
              <input type="date" aria-label={t('Day')} value={shownDay} max={today}
              onChange={(event) => { setDay(event.target.value && event.target.value !== today ? event.target.value : undefined); setChosen(new Set()); }}
              className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-primary" />
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input type="search" aria-label={t('Search by name')} placeholder={t('Search by name')} value={search} onChange={(event) => setSearch(event.target.value)}
              className="h-10 min-w-0 flex-[1_1_200px] rounded-md border border-line bg-surface px-3 text-sm text-primary max-sm:text-base" />
            <div className="flex gap-1" role="group" aria-label={t('Show')}>
              {(Object.keys(filters) as Filter[]).map((id) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
                  className={`min-h-8 cursor-pointer whitespace-nowrap rounded-md border px-2.5 text-xs font-semibold ${filter === id ? 'border-primary bg-primary !text-white' : 'border-line bg-surface text-primary hover:bg-surface-subtle'}`}>
                  {filters[id].label} {rows.filter(filters[id].keep).length}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-2 flex min-h-10 flex-wrap items-center gap-3 rounded-md bg-surface-subtle px-3 py-1.5 text-sm">
            <span className="text-muted">{chosenRows.length === 0 ? t('Forgot the QR code? Select the employees and write their times.') : t('{0} selected', chosenRows.length)}</span>
            <Button size="sm" variant="primary" className="ms-auto" disabled={chosenRows.length === 0} onClick={() => setEditing(chosenRows)}>{t('Record by hand')}</Button>
          </div>

          {rows.length === 0 ? (
            <p className="my-6 text-sm text-muted">{t('No employees on this project yet. Press “Choose employees”.')}</p>
          ) : shown.length === 0 ? (
            <p className="my-6 text-sm text-muted">{t('No employee matches.')}</p>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className={`${tableClass} min-w-[600px]`}>
                <thead>
                  <tr>
                    <th className="w-8"><input type="checkbox" className="size-4 accent-brand" aria-label={t('Select everyone in the list')} checked={allChosen} onChange={(event) => choose(canChoose, event.target.checked)} /></th>
                    <th>{t('EMPLOYEE')}</th><th>{t('CHECK-IN')}</th><th>{t('CHECK-OUT')}</th><th>{t('WORKED')}</th><th aria-label={t('Actions')} />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((row) => (
                    <tr key={row.key}>
                      <td>{row.userId && <input type="checkbox" className="size-4 accent-brand" aria-label={t('Select {0}', row.name)} checked={chosen.has(row.userId)} onChange={(event) => choose([row], event.target.checked)} />}</td>
                      <td className="font-semibold">
                        {row.name}
                        {row.record && delays(row.record) && <span className="block text-xs font-normal text-danger">{delays(row.record)}</span>}
                        {row.record?.by_hand && <span className="block text-xs font-normal text-muted">{t('by hand')}</span>}
                      </td>
                      {row.record ? (
                        <>
                          <td className="font-mono tabular-nums">{clock(row.record.check_in, row.record.time_zone)}</td>
                          <td className="font-mono tabular-nums">{row.record.check_out ? clock(row.record.check_out, row.record.time_zone) : '—'}</td>
                          <td className="whitespace-nowrap tabular-nums">{workedTime(row.record) ?? (isToday ? t('At work') : <span className="text-warning">{t('No check-out')}</span>)}</td>
                        </>
                      ) : <td colSpan={3} className="text-muted">{t('Not here')}</td>}
                      <td>
                        <div className="flex justify-end gap-1.5">
                          {row.userId && <Button size="sm" aria-label={t('Write the times of {0}', row.name)} title={t('Write the times')} onClick={() => setEditing([row])}><Pencil size={14} aria-hidden /></Button>}
                          {row.record && <Button size="sm" variant="danger" aria-label={t('Delete the attendance of {0}', row.name)} title={t('Delete')} onClick={() => setRemoving(row.record!)}><Trash2 size={14} aria-hidden /></Button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      {editing && (
        <ByHandDialog projectId={projectId} people={editing.map((row) => ({ id: row.userId!, name: row.name, record: row.record }))} day={shownDay} today={today}
          workStart={workStart} workEnd={workEnd} onClose={() => setEditing(null)}
          onSaved={(savedDay) => { setEditing(null); setChosen(new Set()); setDay(savedDay === today ? undefined : savedDay); }} />
      )}
      {choosing && <EmployeesDialog projectId={projectId} onClose={() => setChoosing(false)} />}
      {removing && (
        <ConfirmDialog title={t('Delete this attendance')} isPending={remove.isPending} onClose={() => setRemoving(null)}
          onConfirm={async () => { await remove.mutateAsync(removing.id); setRemoving(null); }}>
          <p><Rich text="Delete the attendance of {0} on {1}? Do this when someone else scanned with this account." values={[<strong>{removing.worker_name}</strong>, formatDate(removing.day)]} /></p>
        </ConfirmDialog>
      )}
    </div>
  );
}
