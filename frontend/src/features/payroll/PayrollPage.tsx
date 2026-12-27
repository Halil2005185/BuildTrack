import { plural, t } from '../../i18n';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, FileSpreadsheet, Lock, Pencil } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { PageIntro } from '../../components/ui/PageIntro';
import { Panel } from '../../components/ui/Panel';
import { useFirstRows } from '../../hooks/useFirstRows';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useIsCompanyAdmin } from '../../hooks/useCanEdit';
import { usePayroll } from '../../hooks/usePayroll';
import { useAuthStore } from '../../store/authStore';
import type { PayrollRow } from '../../types/payroll';
import { formatDate } from '../../utils/format';
import { tableClass } from '../attendance/times';
import { CloseMonth } from './CloseMonth';
import { hours, money, monthName, moveMonth, thisMonth, totalOf } from './months';
import { PayDialog } from './PayDialog';
import { PayRulesDialog } from './PayRulesDialog';
import { downloadPayroll } from './payrollExcel';

// Company admin: what every employee earns in a month, from the attendance of all projects.
export function PayrollPage() {
  const isCompanyAdmin = useIsCompanyAdmin();
  const companyName = useAuthStore((state) => state.user?.company_name) ?? t('Company');
  const currency = useAuthStore((state) => state.user?.company_currency) ?? 'USD';
  const [month, setMonth] = useState(thisMonth);
  const payroll = usePayroll(month, isCompanyAdmin);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());   // user ids
  const [editing, setEditing] = useState<PayrollRow[] | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [excel, setExcel] = useState<'' | 'making' | 'failed'>('');
  const [search, setSearch] = useState('');
  const rows = payroll.data?.people ?? [];
  const wanted = search.trim().toLowerCase();
  const shown = rows.filter((row) => row.name.toLowerCase().includes(wanted));
  const { first, more } = useFirstRows(shown);

  const intro = <PageIntro eyebrow={t('COMPANY')} title={`${companyName} · ${t('Payroll')}`} subtitle={t('Calculated from the attendance of all your projects. You decide for each employee: paid per day or per hour.')} />;
  if (!isCompanyAdmin) return <div className="flex flex-col gap-5">{intro}<Panel><p className="m-0 text-sm text-muted">{t('Only the company admin can see the payroll.')}</p></Panel></div>;

  const closed = payroll.data?.closed ?? null;
  const loading = payroll.isPlaceholderData;   // another month is still on the screen
  const canChoose = closed ? [] : rows.filter((row) => row.user_id);
  const canChooseShown = closed ? [] : shown.filter((row) => row.user_id);
  const chosenRows = canChoose.filter((row) => chosen.has(row.user_id!));
  const notSet = rows.filter((row) => row.amount === null && row.minutes > 0).length;
  const noCheckOut = rows.reduce((sum, row) => sum + row.no_check_out, 0);
  const short = rows.reduce((sum, row) => sum + (row.pay_type === 'DAY' ? row.short_days : 0), 0);

  function choose(ids: string[], on: boolean) {
    const next = new Set(chosen);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    setChosen(next);
  }

  async function makeExcel() {
    setExcel('making');
    try {
      await downloadPayroll(companyName, month, currency, rows);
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
            <Button aria-label={t('Month before')} onClick={() => setMonth(moveMonth(month, -1))}><ChevronLeft size={16} className="rtl:-scale-x-100" aria-hidden /></Button>
            <strong className="w-36 text-center text-base" aria-live="polite">{monthName(month)}</strong>
            <Button aria-label={t('Next month')} disabled={month >= thisMonth()} onClick={() => setMonth(moveMonth(month, 1))}><ChevronRight size={16} className="rtl:-scale-x-100" aria-hidden /></Button>
          </div>
          <div>
            <div className="text-xs text-muted">{month === thisMonth() && !closed ? t('Total until now') : t('Total')}</div>
            <div className="text-2xl leading-tight font-bold tabular-nums">{payroll.isSuccess && !loading ? money(totalOf(rows)) : '…'}</div>
          </div>
          <div className="ms-auto flex flex-wrap gap-2 max-sm:ms-0 max-sm:w-full max-sm:[&>button]:w-full">
          {payroll.data && <CloseMonth key={month} month={month} payroll={payroll.data} disabled={loading} />}
          <Button variant="primary" icon={<FileSpreadsheet size={16} aria-hidden />} disabled={rows.length === 0 || loading || excel === 'making'} onClick={() => void makeExcel()}>
            {excel === 'making' ? t('Making the file…') : t('Download Excel')}
          </Button>
          </div>
        </div>
        {excel === 'failed' && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{t('The Excel file could not be made. Try again.')}</p>}
        {!loading && closed && (
          <p className="mt-3 mb-0 flex items-start gap-2 text-sm"><Lock size={16} className="mt-0.5 shrink-0" aria-hidden /><span>{t('Closed by {0} on {1}. The numbers don’t change anymore.', closed.by, formatDate(closed.at))}{closed.changed && <span className="text-warning">{' '}{t('The attendance was changed after that. To count it, open the month again.')}</span>}</span></p>
        )}
        {!loading && !closed && notSet > 0 && <p className="mt-3 mb-0 text-sm text-warning">{plural(notSet, '1 person worked but has no pay set.', '{0} people worked but have no pay set.')}{' '}{t('They are not in the total.')}</p>}
        {!loading && !closed && noCheckOut > 0 && <p className="mt-3 mb-0 text-sm text-warning">{plural(noCheckOut, '1 day has no check-out, so it is not paid.', '{0} days have no check-out, so they are not paid.')}{' '}{t('Write the time on the Attendance page of the project.')}</p>}
        {!loading && !closed && short > 0 && <p className="mt-3 mb-0 text-sm text-warning">{plural(short, '1 day was too short to be paid.', '{0} days were too short to be paid.')}{' '}{t('See “Rules for a day”.')}</p>}
      </Panel>

      {payroll.isPending ? <LoadingState label={t('Loading the payroll…')} /> : payroll.isError ? <ErrorState error={payroll.error} onRetry={() => void payroll.refetch()} /> : (
        <Panel title={t('Employees')} action={!closed && payroll.data && <Button size="sm" onClick={() => setRulesOpen(true)}>{t('Rules for a day')}</Button>}>
          {rows.length === 0 ? <p className="m-0 text-sm text-muted">{t('Your company has no employees yet. Add them in “Team”.')}</p> : (
            <>
              {rows.length > 6 && <input type="search" aria-label={t('Search by name')} placeholder={t('Search by name')} value={search} onChange={(event) => setSearch(event.target.value)}
                className="mb-3 h-10 w-full max-w-sm rounded-md border border-line bg-surface px-3 text-sm text-primary max-sm:max-w-none max-sm:text-base" />}
              {!closed && <div className="mb-2 flex min-h-10 flex-wrap items-center gap-3 rounded-md bg-surface-subtle px-3 py-1.5 text-sm">
                <span className="text-muted">{chosenRows.length === 0 ? t('Select employees who earn the same, and set their pay together.') : t('{0} selected', chosenRows.length)}</span>
                <Button size="sm" variant="primary" className="ms-auto" disabled={chosenRows.length === 0} onClick={() => setEditing(chosenRows)}>{t('Set the pay')}</Button>
              </div>}
              <div className={`w-full overflow-x-auto ${loading ? 'opacity-50' : ''}`} aria-busy={loading}>
                <table className={`${tableClass} min-w-[640px]`}>
                  <thead>
                    <tr>
                      <th className="w-8">{!closed && <input type="checkbox" className="size-4 accent-brand" aria-label={t('Select everyone')} checked={canChooseShown.length > 0 && canChooseShown.every((row) => chosen.has(row.user_id!))} onChange={(event) => choose(canChooseShown.map((row) => row.user_id!), event.target.checked)} />}</th>
                      <th>{t('EMPLOYEE')}</th><th>{t('PAY')}</th><th>{t('DAYS')}</th><th>{t('HOURS')}</th><th className="!text-end">{t('TOTAL')}</th><th aria-label={t('Actions')} />
                    </tr>
                  </thead>
                  <tbody>
                    {first.map((row) => (
                      <tr key={row.user_id ?? `deleted-${row.name}`}>
                        <td>{!closed && row.user_id && <input type="checkbox" className="size-4 accent-brand" aria-label={t('Select {0}', row.name)} checked={chosen.has(row.user_id)} onChange={(event) => choose([row.user_id!], event.target.checked)} />}</td>
                        <td className="font-semibold">{row.name}{!row.user_id && <span className="block text-xs font-normal text-muted">{t('account deleted')}</span>}</td>
                        <td className="whitespace-nowrap tabular-nums">{row.rate === null ? <span className="text-muted">{t('Not set')}</span> : <>{money(row.rate)} <span className="text-muted">/ {row.pay_type === 'DAY' ? t('day') : t('hour')}</span></>}</td>
                        <td className="tabular-nums">{row.days}{row.half_days > 0 && <span className="block text-xs text-muted">{plural(row.half_days, '1 half day', '{0} half days')}</span>}{row.short_days > 0 && row.pay_type === 'DAY' && <span className="block text-xs text-warning">{t('{0} too short', row.short_days)}</span>}</td>
                        <td className="whitespace-nowrap tabular-nums">{hours(row.minutes)}{row.no_check_out > 0 && <span className="block text-xs text-warning">{t('{0} without check-out', row.no_check_out)}</span>}</td>
                        <td className="whitespace-nowrap text-end font-semibold tabular-nums">{row.amount === null ? '—' : money(row.amount)}</td>
                        <td className="text-end">{!closed && row.user_id && <Button size="sm" aria-label={t('Set the pay of {0}', row.name)} title={t('Set the pay')} onClick={() => setEditing([row])}><Pencil size={14} aria-hidden /></Button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {shown.length === 0 && <p className="m-0 p-3 text-sm text-muted">{t('No employee matches.')}</p>}
              </div>
              {more}
            </>
          )}
        </Panel>
      )}
      {rulesOpen && payroll.data && <PayRulesDialog rules={payroll.data.rules} onClose={() => setRulesOpen(false)} />}
      {editing && <PayDialog month={month} people={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setChosen(new Set()); }} />}
    </div>
  );
}
