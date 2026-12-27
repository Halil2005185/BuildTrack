import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { fieldClass } from '../../components/ui/fieldClass';
import { Modal } from '../../components/ui/Modal';
import { useSaveByHand } from '../../hooks/useAttendance';
import { t } from '../../i18n';
import type { AttendanceRow } from '../../types/attendance';
import { chosenNames } from '../../utils/names';
import { workOf } from './periods';
import { clock, duration } from './times';

interface ByHandDialogProps {
  projectId: string;
  ids: string[];
  /** Those of them that were on an opened page. */
  known: AttendanceRow[];
  day: string;
  today: string;
  workStart: string | null;
  workEnd: string | null;
  onClose: () => void;
  onSaved: (day: string) => void;
}

const MOST_PERIODS = 10;

// The engineer writes the times: when the QR code was forgotten, or to correct one person.
export function ByHandDialog({ projectId, ids, known, day: firstDay, today, workStart, workEnd, onClose, onSaved }: ByHandDialogProps) {
  const save = useSaveByHand(projectId);
  const one = ids.length === 1 ? known[0]?.record : undefined;
  const [day, setDay] = useState(firstDay);
  const [periods, setPeriods] = useState(() => one
    ? one.periods.map((period) => ({ checkIn: clock(period.check_in, one.time_zone), checkOut: period.check_out ? clock(period.check_out, one.time_zone) : '' }))
    // Today the work is not over yet: leave the end empty.
    : [{ checkIn: workStart ?? '08:00', checkOut: firstDay === today ? '' : workEnd ?? '17:00' }]);
  const replaced = day === firstDay ? known.filter((person) => person.record).length : 0;
  const work = workOf(periods, workStart, workEnd);
  const last = periods.length - 1;

  const change = (index: number, changes: Partial<(typeof periods)[number]>) => setPeriods(periods.map((period, i) => (i === index ? { ...period, ...changes } : period)));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await save.mutateAsync({ day, workerIds: ids, periods: periods.map(({ checkIn, checkOut }) => ({ checkIn, checkOut: checkOut || null })) });
      onSaved(day);
    } catch {
      // shown below
    }
  }

  return (
    <Modal title={t('Record by hand')} onClose={onClose} onSubmit={submit} submitLabel={save.isPending ? t('Saving…') : t('Save')} submitDisabled={save.isPending}>
      <p className="mt-0 mb-4 text-sm font-semibold break-words text-primary">
        {chosenNames(known, ids.length)}
      </p>
      <label className={`${fieldClass} mb-3`}><span>{t('Date')}</span><input type="date" required max={today} value={day} onChange={(event) => setDay(event.target.value)} /></label>
      {periods.map((period, index) => (
        <div key={index} className="mb-3 flex items-end gap-2">
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
            <label className={fieldClass}><span>{index === 0 ? t('Start of work') : t('Came back')}</span><input type="time" required value={period.checkIn} onChange={(event) => change(index, { checkIn: event.target.value })} /></label>
            <label className={fieldClass}><span>{index === last ? t('End of work (optional)') : t('Left')}</span><input type="time" required={index !== last} value={period.checkOut} onChange={(event) => change(index, { checkOut: event.target.value })} /></label>
          </div>
          {periods.length > 1 && <Button type="button" variant="danger" aria-label={t('Delete this time')} title={t('Delete this time')} onClick={() => setPeriods(periods.filter((_, i) => i !== index))}><Trash2 size={14} aria-hidden /></Button>}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" size="sm" className="min-h-9" icon={<Plus size={14} aria-hidden />} disabled={!periods[last].checkOut || periods.length >= MOST_PERIODS} onClick={() => setPeriods([...periods, { checkIn: periods[last].checkOut, checkOut: '' }])}>{t('Left and came back')}</Button>
        {work.minutes > 0 && <strong className="text-sm" role="status">{work.nextDay ? t('{0}, ends on the next day', duration(work.minutes)) : duration(work.minutes)}</strong>}
      </div>
      {ids.length > known.length ? <p className="mt-3 mb-0 text-xs text-warning">{t('The times already recorded are replaced.')}</p> : replaced > 0 && <p className="mt-3 mb-0 text-xs text-warning">{replaced === 1 ? t('The times already recorded are replaced.') : t('The times already recorded for {0} of them are replaced.', replaced)}</p>}
      {save.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(save.error)}</p>}
    </Modal>
  );
}
