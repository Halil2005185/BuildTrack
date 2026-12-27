import { t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Panel } from '../../components/ui/Panel';
import { useSetWorkHours } from '../../hooks/useAttendance';
import { fieldClass } from '../../components/ui/fieldClass';

// When the work day of this project starts and ends. Whoever checks in later is marked as late.
export function WorkHours({ projectId, workStart, workEnd }: { projectId: string; workStart: string | null; workEnd: string | null }) {
  const save = useSetWorkHours(projectId);
  const [start, setStart] = useState(workStart ?? '08:00');
  const [end, setEnd] = useState(workEnd ?? '17:00');
  const isSaved = start === workStart && end === workEnd;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate({ workStart: start, workEnd: end });
  }

  return (
    <Panel title={t('Work hours')} description={workStart ? t('Whoever checks in after the start is marked as late.') : t('Save the hours to see who is late.')}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <label className={fieldClass}><span>{t('Start')}</span><input type="time" required value={start} onChange={(event) => setStart(event.target.value)} /></label>
          <label className={fieldClass}><span>{t('End')}</span><input type="time" required value={end} onChange={(event) => setEnd(event.target.value)} /></label>
        </div>
        {end < start && <p className="m-0 text-xs text-muted">{t('Night shift: the work ends on the next day.')}</p>}
        <Button type="submit" size="sm" className="self-start" disabled={isSaved || save.isPending}>{save.isPending ? t('Saving…') : isSaved ? t('Saved') : t('Save hours')}</Button>
        {save.isError && <p className="m-0 text-xs text-danger" role="alert">{getErrorMessage(save.error)}</p>}
      </form>
    </Panel>
  );
}
