import { useState, type FormEvent } from 'react';
import type { CreateProjectInput, Project } from '../../types/project';
import { Modal } from '../../components/ui/Modal';

interface ProjectDialogProps {
  project?: Project;
  onClose: () => void;
  onSave: (values: CreateProjectInput) => Promise<void> | void;
}

function dateInputValue(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function ProjectDialog({ project, onClose, onSave }: ProjectDialogProps) {
  const [name, setName] = useState(project?.name ?? '');
  const [location, setLocation] = useState(project?.location ?? '');
  const [client, setClient] = useState(project?.client ?? '');
  const [floorCount, setFloorCount] = useState(project?.floorCount ?? 1);
  const [startDate, setStartDate] = useState(project?.startDate ?? dateInputValue());
  const [plannedFinishDate, setPlannedFinishDate] = useState(project?.plannedFinishDate ?? '');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      await onSave({ name: name.trim(), location: location.trim(), client: client.trim(), floorCount, startDate, plannedFinishDate });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save this project.');
    }
  }

  return (
    <Modal title={project ? 'Edit project' : 'New project'} onClose={onClose} onSubmit={submit} submitLabel={project ? 'Save changes' : 'Create project'}>
      <div className="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        <label className="col-span-full flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted max-sm:col-auto">
          <span>Project name</span>
          <input autoFocus required value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. North Tower" />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted">
          <span>Location</span>
          <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="City or site address" />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted">
          <span>Client</span>
          <input value={client} onChange={(event) => setClient(event.target.value)} placeholder="Client name" />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted">
          <span>Number of floors</span>
          <input type="number" min="1" step="1" required value={floorCount} onChange={(event) => { setFloorCount(Number(event.target.value)); setError(''); }} />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted">
          <span>Start date</span>
          <input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label className="col-span-full flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted max-sm:col-auto">
          <span>Planned finish</span>
          <input type="date" required value={plannedFinishDate} onChange={(event) => setPlannedFinishDate(event.target.value)} />
        </label>
        {error && <p className="col-span-full m-0 text-xs text-danger" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
