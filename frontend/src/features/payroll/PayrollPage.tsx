import { useState } from 'react';
import { ChevronLeft, ChevronRight, FileSpreadsheet, Pencil } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { PageIntro } from '../../components/ui/PageIntro';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useIsCompanyAdmin } from '../../hooks/useCanEdit';
import { usePayroll } from '../../hooks/usePayroll';
import { useAuthStore } from '../../store/authStore';
import type { PayrollRow } from '../../types/payroll';
import { tableClass } from '../attendance/times';
import { hours, money, monthName, moveMonth, thisMonth, totalOf } from './months';
import { PayDialog } from './PayDialog';
import { downloadPayroll } from './payrollExcel';

// Company admin: what every employee earns in a month, from the attendance of all projects.
export function PayrollPage() {
  const isCompanyAdmin = useIsCompanyAdmin();
  const companyName = useAuthStore((state) => state.user?.company_name) ?? 'Company';
  const [month, setMonth] = useState(thisMonth);
  const payroll = usePayroll(month, isCompanyAdmin);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());   // user ids
  const [editing, setEditing] = useState<PayrollRow[] | null>(null);
  const [excel, setExcel] = useState<'' | 'making' | 'failed'>('');

  const intro = <PageIntro eyebrow="COMPANY" title={`${companyName} · Payroll`} subtitle="Calculated from the attendance of all your projects. You decide for each employee: paid per day or per hour." />;
  if (!isCompanyAdmin) return <div className="flex flex-col gap-5">{intro}<Panel><p className="m-0 text-sm text-muted">Only the company admin can see the payroll.</p></Panel></div>;

  const rows = payroll.data ?? [];
  const loading = payroll.isPlaceholderData;   // another month is still on the screen
  const canChoose = rows.filter((row) => row.user_id);
  const chosenRows = canChoose.filter((row) => chosen.has(row.user_id!));
  const notSet = rows.filter((row) => row.amount === null && row.days > 0).length;
  const noCheckOut = rows.reduce((sum, row) => sum + (row.pay_type === 'HOUR' ? row.no_check_out : 0), 0);

  function choose(ids: string[], on: boolean) {
    const next = new Set(chosen);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    setChosen(next);
  }

  async function makeExcel() {
    setExcel('making');
    try {
      await downloadPayroll(companyName, month, rows);
      setExcel('');
    } catch {
      setExcel('failed');
    }
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      {intro}
      <Panel>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="flex items-center gap-2">
            <Button aria-label="Month before" onClick={() => setMonth(moveMonth(month, -1))}><ChevronLeft size={16} aria-hidden /></Button>
            <strong className="w-36 text-center text-base" aria-live="polite">{monthName(month)}</strong>
            <Button aria-label="Next month" disabled={month >= thisMonth()} onClick={() => setMonth(moveMonth(month, 1))}><ChevronRight size={16} aria-hidden /></Button>
          </div>
          <div>
            <div className="text-xs text-muted">{month === thisMonth() ? 'Total until now' : 'Total'}</div>
            <div className="text-2xl leading-tight font-bold tabular-nums">{payroll.isSuccess && !loading ? money(totalOf(rows)) : '…'}</div>
          </div>
          <Button variant="primary" className="ml-auto max-sm:ml-0 max-sm:w-full" icon={<FileSpreadsheet size={16} aria-hidden />} disabled={rows.length === 0 || loading || excel === 'making'} onClick={() => void makeExcel()}>
            {excel === 'making' ? 'Making the file…' : 'Download Excel'}
          </Button>
        </div>
        {excel === 'failed' && <p className="mt-3 mb-0 text-xs text-danger" role="alert">The Excel file could not be made. Try again.</p>}
        {!loading && notSet > 0 && <p className="mt-3 mb-0 text-sm text-warning">{notSet === 1 ? '1 person worked but has no pay set.' : `${notSet} people worked but have no pay set.`} They are not in the total.</p>}
        {!loading && noCheckOut > 0 && <p className="mt-3 mb-0 text-sm text-warning">{noCheckOut === 1 ? '1 day has no check-out, so its hours are not paid.' : `${noCheckOut} days have no check-out, so their hours are not paid.`} Write the time on the Attendance page of the project.</p>}
      </Panel>

      {payroll.isPending ? <LoadingState label="Loading the payroll…" /> : payroll.isError ? <ErrorState error={payroll.error} onRetry={() => void payroll.refetch()} /> : (
        <Panel title="Employees">
          {rows.length === 0 ? <p className="m-0 text-sm text-muted">Your company has no employees yet. Add them in “Team”.</p> : (
            <>
              <div className="mb-2 flex min-h-10 flex-wrap items-center gap-3 rounded-md bg-surface-subtle px-3 py-1.5 text-sm">
                <span className="text-muted">{chosenRows.length === 0 ? 'Select employees who earn the same, and set their pay together.' : `${chosenRows.length} selected`}</span>
                <Button size="sm" variant="primary" className="ml-auto" disabled={chosenRows.length === 0} onClick={() => setEditing(chosenRows)}>Set the pay</Button>
              </div>
              <div className={`w-full overflow-x-auto ${loading ? 'opacity-50' : ''}`} aria-busy={loading}>
                <table className={`${tableClass} min-w-[640px]`}>
                  <thead>
                    <tr>
                      <th className="w-8"><input type="checkbox" className="size-4 accent-brand" aria-label="Select everyone" checked={canChoose.length > 0 && chosenRows.length === canChoose.length} onChange={(event) => choose(canChoose.map((row) => row.user_id!), event.target.checked)} /></th>
                      <th>EMPLOYEE</th><th>PAY</th><th>DAYS</th><th>HOURS</th><th className="!text-right">TOTAL</th><th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.user_id ?? `deleted-${row.name}`}>
                        <td>{row.user_id && <input type="checkbox" className="size-4 accent-brand" aria-label={`Select ${row.name}`} checked={chosen.has(row.user_id)} onChange={(event) => choose([row.user_id!], event.target.checked)} />}</td>
                        <td className="font-semibold">{row.name}{!row.user_id && <span className="block text-xs font-normal text-muted">account deleted</span>}</td>
                        <td className="whitespace-nowrap tabular-nums">{row.rate === null ? <span className="text-muted">Not set</span> : <>{money(row.rate)} <span className="text-muted">/ {row.pay_type === 'DAY' ? 'day' : 'hour'}</span></>}</td>
                        <td className="tabular-nums">{row.days}</td>
                        <td className="whitespace-nowrap tabular-nums">{hours(row.minutes)}{row.no_check_out > 0 && <span className="block text-xs text-warning">{row.no_check_out} without check-out</span>}</td>
                        <td className="whitespace-nowrap text-right font-semibold tabular-nums">{row.amount === null ? '—' : money(row.amount)}</td>
                        <td className="text-right">{row.user_id && <Button size="sm" aria-label={`Set the pay of ${row.name}`} title="Set the pay" onClick={() => setEditing([row])}><Pencil size={14} aria-hidden /></Button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Panel>
      )}
      {editing && <PayDialog month={month} people={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setChosen(new Set()); }} />}
    </div>
  );
}
