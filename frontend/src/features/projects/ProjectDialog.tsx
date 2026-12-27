import { plural, t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import type { CreateProjectInput, Project } from '../../types/project';
import { IfcFileField } from '../../components/ui/IfcFileField';
import { Modal } from '../../components/ui/Modal';
import { getErrorMessage } from '../../api/client';
import { useCreateProject, useUpdateProject } from '../../hooks/useProjects';
import { useImportBuildings } from '../../hooks/useModels';
import { todayInput } from '../../utils/format';
import { ifcFileProblem } from '../../utils/ifcFile';

interface ProjectDialogProps {
  project?: Project;
  onClose: () => void;
  onSaved?: (project: Project) => void;
}

// The browser knows its own time zone, which is nearly always the one of the site.
const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
const timeZones = Intl.supportedValuesOf('timeZone');

const fieldClass = 'flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted [&_select]:h-10 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-line [&_select]:bg-surface [&_select]:px-3 [&_select]:text-sm [&_select]:font-normal [&_select]:text-primary';

export function ProjectDialog({ project, onClose, onSaved }: ProjectDialogProps) {
  const [name, setName] = useState(project?.name ?? '');
  const [location, setLocation] = useState(project?.location ?? '');
  const [client, setClient] = useState(project?.client ?? '');
  const [startDate, setStartDate] = useState(project?.start_date ?? todayInput());
  const [endDate, setEndDate] = useState(project?.end_date ?? '');
  const [contingency, setContingency] = useState(project?.contingency ?? 10);
  const [timeZone, setTimeZone] = useState(project?.time_zone ?? here);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [moveStages, setMoveStages] = useState(true);
  const movedDays = project && startDate ? Math.round((Date.parse(startDate) - Date.parse(project.start_date)) / 86_400_000) : 0;
  const [error, setError] = useState('');
  const createProject = useCreateProject();
  const updateProject = useUpdateProject(project?.id ?? '');
  // New project only: an IFC file adds the buildings and floors by itself.
  const importBuildings = useImportBuildings();
  const [file, setFile] = useState<File | null>(null);
  const [percent, setPercent] = useState(0);
  const [created, setCreated] = useState<Project | null>(null);   // the project is saved, but its file failed
  const isPending = createProject.isPending || updateProject.isPending || importBuildings.isPending;

  function finish(saved: Project) {
    onSaved?.(saved);
    onClose();
  }

  function close() {
    if (importBuildings.isPending) return;
    if (created) finish(created);
    else onClose();
  }

  function chooseFile(chosen: File | null) {
    const problem = chosen ? ifcFileProblem(chosen) : '';
    setError(problem);
    setFile(problem ? null : chosen);
  }

  // Creates the project (once), then adds the buildings of the file, if there is one.
  async function createWithFile(values: CreateProjectInput) {
    const saved = created ?? await createProject.mutateAsync(values);
    if (file) {
      setCreated(saved);
      setPercent(0);
      await importBuildings.mutateAsync({ projectId: saved.id, file, onProgress: setPercent });
    }
    finish(saved);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (endDate <= startDate) {
      setError(t('Planned finish must be after the start date.'));
      return;
    }
    const values = {
      name: name.trim(),
      location: location.trim(),
      client: client.trim(),
      startDate,
      endDate,
      contingency,
      timeZone,
      ...(ownerEmail.trim() ? { ownerEmail: ownerEmail.trim() } : {}),
    };
    try {
      if (project) finish(await updateProject.mutateAsync({ ...values, moveStages: movedDays !== 0 && moveStages }));
      else await createWithFile(values);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  const submitLabel = importBuildings.isPending
    ? percent < 100 ? t('Uploading {0}%', percent) : t('Reading the buildings…')
    : isPending ? t('Saving…')
      : project ? t('Save changes')
        : created ? file ? t('Try the file again') : t('Continue without a file')
          : t('Create project');

  // The project exists already: only the file is left.
  if (created) {
    return (
      <Modal title={t('New project · {0}', created.name)} onClose={close} onSubmit={submit} submitLabel={submitLabel} submitDisabled={isPending}>
        <div className="flex flex-col gap-3.5">
          <IfcFileField label={t('IFC file')} hint={t('Or continue and add the buildings yourself')} file={file} disabled={isPending} onChange={chooseFile} />
          {importBuildings.isPending && <p className="m-0 text-xs text-muted" role="status">{t('The project is saved. A big file can take a minute.')}</p>}
          {error && <p className="m-0 text-xs text-danger" role="alert">{t('The project is saved, but its buildings were not added.')}{' '}{error}</p>}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={project ? t('Edit project') : t('New project')}
      onClose={close}
      onSubmit={submit}
      submitLabel={submitLabel}
      submitDisabled={isPending}
    >
      <div className="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        {!project && (
          <div className="col-span-full max-sm:col-auto">
            <IfcFileField label={t('IFC file of the site (optional)')} hint={t('Adds the buildings, floors and 3D model for you')} file={file} disabled={isPending} onChange={chooseFile} />
          </div>
        )}
        <label className={`col-span-full max-sm:col-auto ${fieldClass}`}>
          <span>{t('Project name')}</span>
          <input autoFocus required minLength={2} value={name} onChange={(event) => setName(event.target.value)} placeholder={t('e.g. North Tower')} />
        </label>
        <label className={fieldClass}>
          <span>{t('Location')}</span>
          <input required minLength={2} value={location} onChange={(event) => setLocation(event.target.value)} placeholder={t('City or site address')} />
        </label>
        <label className={fieldClass}>
          <span>{t('Client')}</span>
          <input required minLength={2} value={client} onChange={(event) => setClient(event.target.value)} placeholder={t('Client name')} />
        </label>
        <label className={fieldClass}>
          <span>{t('Start date')}</span>
          <input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label className={fieldClass}>
          <span>{t('Planned finish')}</span>
          <input type="date" required value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </label>
        <label className={fieldClass}>
          <span>{t('Contingency (%)')}</span>
          <input type="number" min="0" max="50" step="any" required value={contingency} onChange={(event) => setContingency(Number(event.target.value))} />
        </label>
        <label className={fieldClass}>
          <span>{t('Time zone of the site')}</span>
          <select value={timeZone} onChange={(event) => setTimeZone(event.target.value)}>
            {[...new Set([timeZone, ...timeZones])].sort().map((zone) => <option key={zone} value={zone}>{zone.replaceAll('_', ' ')}</option>)}
          </select>
        </label>
        <label className={`col-span-full max-sm:col-auto ${fieldClass}`}>
          <span>{t('Owner email (optional)')}</span>
          <input type="email" value={ownerEmail} onChange={(event) => setOwnerEmail(event.target.value)} placeholder={project ? t('Leave empty to keep the current owner') : t('Owner account that can read this project')} />
        </label>
        {movedDays !== 0 && (
          <label className="col-span-full flex cursor-pointer items-start gap-2.5 rounded-md border border-line bg-surface-subtle p-3 text-xs text-primary max-sm:col-auto">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-brand" checked={moveStages} onChange={(event) => setMoveStages(event.target.checked)} />
            <span>{movedDays > 0 ? plural(movedDays, 'Move the stages that have not started 1 day later too', 'Move the stages that have not started {0} days later too') : plural(-movedDays, 'Move the stages that have not started 1 day earlier too', 'Move the stages that have not started {0} days earlier too')}<span className="mt-0.5 block text-muted">{t('Stages with a finished floor or a cost keep their dates.')}</span></span>
          </label>
        )}
        {error && <p className="col-span-full m-0 text-xs text-danger" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
