import { t } from '../../i18n';
import { Rich } from '../../i18n/rich';
import { useState } from 'react';
import { Pencil, Trash2, Users } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useAttendanceDay, useDeleteAttendance } from '../../hooks/useAttendance';
import { getErrorMessage } from '../../api/client';
import { getAttendanceIds } from '../../api/attendance';
import { Pager } from '../../components/list/Pager';
import { SearchField } from '../../components/list/SearchField';
import { useChosen } from '../../hooks/useChosen';
import { usePageQuery } from '../../hooks/usePageQuery';
import type { AttendanceRecord, AttendanceRow } from '../../types/attendance';
import { formatDate } from '../../utils/format';
import { ByHandDialog } from './ByHandDialog';
import { DayCode } from './DayCode';
import { EmployeesDialog } from './EmployeesDialog';
import { LastScan } from './LastScan';
import { breaks, clock, delays, tableClass, workedTime } from './times';
import { WorkHours } from './WorkHours';

const filters = { all: t('All'), came: t('Came'), late: t('Late'), absent: t('Not here') };
type Filter = keyof typeof filters;

// One day of a site, for the engineer and the company admin: the QR code, who came and who did not.
export function SiteDay({ projectId, projectName }: { projectId: string; projectName: string }) {
  const { query, change } = usePageQuery(['day', 'show']);   // no day = today
  const show = (query.show ?? 'all') as Filter;
  const attendance = useAttendanceDay(projectId, query);
  const remove = useDeleteAttendance(projectId);
  const rows = attendance.data?.rows ?? [];
  const people = useChosen({ page: rows, idOf: (row) => row.userId, choosable: attendance.data?.choosable ?? 0, loadIds: () => getAttendanceIds(projectId, query) });
  const [editing, setEditing] = useState<{ ids: string[]; known: AttendanceRow[] } | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [removing, setRemoving] = useState<AttendanceRecord | null>(null);

  if (attendance.isPending) return <LoadingState label={t('Loading attendance…')} />;
  if (attendance.isError) return <ErrorState error={attendance.error} onRetry={() => void attendance.refetch()} />;

  const { today, code, counts, total, lastScan, workStart, workEnd } = attendance.data;
  const shownDay = (query.day as string | undefined) ?? today;
  const isToday = shownDay === today;
  const numbers: Record<Filter, number> = { ...counts, absent: counts.all - counts.came };
  const known = [...people.chosen.values()].filter((row) => row !== undefined);

  function openDay(day: string) {
    change({ day: day === today ? '' : day });
    people.clear();
  }

  return (
    <div className="grid grid-cols-[320px_minmax(0,1fr)] items-start gap-5 max-lg:grid-cols-1">
      <div className="flex flex-col gap-5">
        <DayCode projectId={projectId} projectName={projectName} today={today} code={code} />
        <WorkHours key={`${workStart}-${workEnd}`} projectId={projectId} workStart={workStart} workEnd={workEnd} />
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        {isToday && <LastScan scan={lastScan} />}
        <Panel
          title={t('Employees')}
          description={t('{0} of {1} came', counts.came, counts.all)}
          action={
            <div className="flex justify-end gap-2 max-sm:flex-col max-sm:items-stretch">
              <Button icon={<Users size={16} aria-hidden />} onClick={() => setChoosing(true)}>{t('Choose employees')}</Button>
              <input type="date" aria-label={t('Day')} value={shownDay} max={today}
              onChange={(event) => openDay(event.target.value || today)}
              className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-primary" />
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <SearchField label={t('Search by name')} value={query.search} onSearch={(search) => change({ search })} className="flex-[1_1_200px]" />
            <div className="flex flex-wrap gap-1" role="group" aria-label={t('Show')}>
              {(Object.keys(filters) as Filter[]).map((id) => (
                <button key={id} type="button" aria-pressed={show === id} onClick={() => change({ show: id === 'all' ? '' : id })}
                  className={`min-h-8 cursor-pointer whitespace-nowrap rounded-md border px-2.5 text-xs font-semibold ${show === id ? 'border-primary bg-primary !text-white' : 'border-line bg-surface text-primary hover:bg-surface-subtle'}`}>
                  {filters[id]} {numbers[id]}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-2 flex min-h-10 flex-wrap items-center gap-3 rounded-md bg-surface-subtle px-3 py-1.5 text-sm">
            <span className="text-muted">{people.chosen.size === 0 ? t('Forgot the QR code? Select the employees and write their times.') : t('{0} selected', people.chosen.size)}</span>
            <Button size="sm" variant="primary" className="ms-auto" disabled={people.chosen.size === 0} onClick={() => setEditing({ ids: [...people.chosen.keys()], known })}>{t('Record by hand')}</Button>
          </div>

          {people.error ? <p className="mt-0 mb-2 text-xs text-danger" role="alert">{getErrorMessage(people.error)}</p> : null}
          {counts.all === 0 ? (
            <p className="my-6 text-sm text-muted">{t('No employees on this project yet. Press “Choose employees”.')}</p>
          ) : rows.length === 0 ? (
            <p className="my-6 text-sm text-muted">{t('No employee matches.')}</p>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className={`${tableClass} min-w-[600px]`}>
                <thead>
                  <tr>
                    <th className="w-8"><input type="checkbox" className="size-4 accent-brand" aria-label={t('Select everyone in the list')} disabled={people.loading} checked={people.all} onChange={(event) => void people.chooseAll(event.target.checked)} /></th>
                    <th>{t('EMPLOYEE')}</th><th>{t('CHECK-IN')}</th><th>{t('CHECK-OUT')}</th><th>{t('WORKED')}</th><th aria-label={t('Actions')} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.record?.id ?? row.userId}>
                      <td>{row.userId && <input type="checkbox" className="size-4 accent-brand" aria-label={t('Select {0}', row.name)} checked={people.chosen.has(row.userId)} onChange={(event) => people.choose([row.userId!], event.target.checked)} />}</td>
                      <td className="font-semibold">
                        {row.name}
                        {row.record && delays(row.record) && <span className="block text-xs font-normal text-danger">{delays(row.record)}</span>}
                        {row.record && breaks(row.record) && <span className="block font-mono text-xs font-normal tabular-nums text-muted" dir="ltr">{breaks(row.record)}</span>}
                        {row.record?.by_hand && <span className="block text-xs font-normal text-muted">{t('by hand')}</span>}
                      </td>
                      {row.record ? (
                        <>
                          <td className="font-mono tabular-nums">{clock(row.record.check_in, row.record.time_zone)}</td>
                          <td className="font-mono tabular-nums">{row.record.check_out ? clock(row.record.check_out, row.record.time_zone) : '—'}</td>
                          <td className="whitespace-nowrap tabular-nums">{workedTime(row.record) ?? (row.record.at_work ? t('At work') : <span className="text-warning">{t('No check-out')}</span>)}</td>
                        </>
                      ) : <td colSpan={3} className="text-muted">{t('Not here')}</td>}
                      <td>
                        <div className="flex justify-end gap-1.5">
                          {row.userId && <Button size="sm" aria-label={t('Write the times of {0}', row.name)} title={t('Write the times')} onClick={() => setEditing({ ids: [row.userId!], known: [row] })}><Pencil size={14} aria-hidden /></Button>}
                          {row.record && <Button size="sm" variant="danger" aria-label={t('Delete the attendance of {0}', row.name)} title={t('Delete')} onClick={() => setRemoving(row.record!)}><Trash2 size={14} aria-hidden /></Button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager query={query} total={total} onChange={change} />
        </Panel>
      </div>

      {editing && (
        <ByHandDialog projectId={projectId} ids={editing.ids} known={editing.known} day={shownDay} today={today}
          workStart={workStart} workEnd={workEnd} onClose={() => setEditing(null)}
          onSaved={(savedDay) => { setEditing(null); openDay(savedDay); }} />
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
