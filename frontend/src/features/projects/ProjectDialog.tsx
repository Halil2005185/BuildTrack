import { useState, type FormEvent } from 'react';
import type { Project } from '../../types/project';
import { Modal } from '../../components/ui/Modal';
import { getErrorMessage } from '../../api/client';
import { useCreateProject, useUpdateProject } from '../../hooks/useProjects';
import { todayInput } from '../../utils/format';

interface ProjectDialogProps {
  project?: Project;
  onClose: () => void;
  onSaved?: (project: Project) => void;
}

const fieldClass = 'flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted';

export function ProjectDialog({ project, onClose, onSaved }: ProjectDialogProps) {
  const [name, setName] = useState(project?.name ?? '');
  const [location, setLocation] = useState(project?.location ?? '');
  const [client, setClient] = useState(project?.client ?? '');
  // Only for a new project: its first building. Buildings are managed on the Management page.
  const [floors, setFloors] = useState(1);
  const [basements, setBasements] = useState(0);
  const [startDate, setStartDate] = useState(project?.start_date ?? todayInput());
  const [endDate, setEndDate] = useState(project?.end_date ?? '');
  const [contingency, setContingency] = useState(project?.contingency ?? 10);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [error, setError] = useState('');
  const createProject = useCreateProject();
  const updateProject = useUpdateProject(project?.id ?? '');
  const isPending = createProject.isPending || updateProject.isPending;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (endDate <= startDate) {
      setError('Planned finish must be after the start date.');
      return;
    }
    // Always send every field (including contingency): the backend PATCH would otherwise reset it to 10.
    const values = {
      name: name.trim(),
      location: location.trim(),
      client: client.trim(),
      startDate,
      endDate,
      contingency,
      ...(ownerEmail.trim() ? { ownerEmail: ownerEmail.trim() } : {}),
    };
    try {
      const saved = project
        ? await updateProject.mutateAsync(values)
        : await createProject.mutateAsync({ ...values, floors, basements });
      onSaved?.(saved);
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <Modal
      title={project ? 'Edit project' : 'New project'}
      onClose={onClose}
      onSubmit={submit}
      submitLabel={isPending ? 'Saving…' : project ? 'Save changes' : 'Create project'}
      submitDisabled={isPending}
    >
      <div className="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        <label className={`col-span-full max-sm:col-auto ${fieldClass}`}>
          <span>Project name</span>
          <input autoFocus required minLength={2} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. North Tower" />
        </label>
        <label className={fieldClass}>
          <span>Location</span>
          <input required minLength={2} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="City or site address" />
        </label>
        <label className={fieldClass}>
          <span>Client</span>
          <input required minLength={2} value={client} onChange={(event) => setClient(event.target.value)} placeholder="Client name" />
        </label>
        {!project && (
          <>
            <label className={fieldClass}>
              <span>Floors (ground floor included)</span>
              <input type="number" min="1" max="200" step="1" required value={floors} onChange={(event) => { setFloors(Number(event.target.value)); setError(''); }} />
            </label>
            <label className={fieldClass}>
              <span>Basements</span>
              <input type="number" min="0" max="10" step="1" required value={basements} onChange={(event) => { setBasements(Number(event.target.value)); setError(''); }} />
            </label>
            <p className="col-span-full m-0 text-xs text-muted">This is the first building of the site. If the site has more buildings, add them on the project's Management page.</p>
          </>
        )}
        <label className={fieldClass}>
          <span>Start date</span>
          <input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label className={fieldClass}>
          <span>Planned finish</span>
          <input type="date" required value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </label>
        <label className={fieldClass}>
          <span>Contingency (%)</span>
          <input type="number" min="0" max="50" step="any" required value={contingency} onChange={(event) => setContingency(Number(event.target.value))} />
        </label>
        <label className={`col-span-full max-sm:col-auto ${fieldClass}`}>
          <span>Owner email (optional)</span>
          <input type="email" value={ownerEmail} onChange={(event) => setOwnerEmail(event.target.value)} placeholder={project ? 'Leave empty to keep the current owner' : 'Owner account that can read this project'} />
        </label>
        {error && <p className="col-span-full m-0 text-xs text-danger" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
