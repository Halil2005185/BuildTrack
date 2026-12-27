import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../api/client';
import { Modal } from '../../components/ui/Modal';
import { useSaveByHand } from '../../hooks/useAttendance';
import type { AttendanceRecord } from '../../types/attendance';
import { fieldClass } from '../../components/ui/fieldClass';
import { clock } from './times';

interface ByHandDialogProps {
  projectId: string;
  people: { id: string; name: string; record?: AttendanceRecord }[];
  day: string;
  today: string;
  workStart: string | null;
  workEnd: string | null;
  onClose: () => void;
  onSaved: (day: string) => void;
}

// The engineer writes the times: when the QR code was forgotten, or to correct one person.
export function ByHandDialog({ projectId, people, day: firstDay, today, workStart, workEnd, onClose, onSaved }: ByHandDialogProps) {
  const save = useSaveByHand(projectId);
  const one = people.length === 1 ? people[0].record : undefined;
  const [day, setDay] = useState(firstDay);
  const [checkIn, setCheckIn] = useState(one ? clock(one.check_in, one.time_zone) : workStart ?? '08:00');
  // Today the work is not over yet: leave the end empty.
  const [checkOut, setCheckOut] = useState(one ? (one.check_out ? clock(one.check_out, one.time_zone) : '') : firstDay === today ? '' : workEnd ?? '17:00');
  const replaced = day === firstDay ? people.filter((person) => person.record).length : 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await save.mutateAsync({ day, workerIds: people.map((person) => person.id), checkIn, checkOut: checkOut || null });
      onSaved(day);
    } catch {
      // shown below
    }
  }

  return (
    <Modal title="Record by hand" onClose={onClose} onSubmit={submit} submitLabel={save.isPending ? 'Saving…' : 'Save'} submitDisabled={save.isPending}>
      <p className="mt-0 mb-4 text-sm font-semibold break-words text-primary">
        {people.slice(0, 3).map((person) => person.name).join(', ')}{people.length > 3 && ` and ${people.length - 3} more`}
      </p>
      <div className="grid grid-cols-3 gap-3 max-sm:grid-cols-1">
        <label className={fieldClass}><span>Date</span><input type="date" required max={today} value={day} onChange={(event) => setDay(event.target.value)} /></label>
        <label className={fieldClass}><span>Start of work</span><input type="time" required value={checkIn} onChange={(event) => setCheckIn(event.target.value)} /></label>
        <label className={fieldClass}><span>End of work (optional)</span><input type="time" value={checkOut} onChange={(event) => setCheckOut(event.target.value)} /></label>
      </div>
      {replaced > 0 && <p className="mt-3 mb-0 text-xs text-warning">{replaced === 1 ? 'The times already recorded are replaced.' : `The times already recorded for ${replaced} of them are replaced.`}</p>}
      {save.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(save.error)}</p>}
    </Modal>
  );
}
