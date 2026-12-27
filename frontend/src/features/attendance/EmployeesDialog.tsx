import { t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../api/client';
import type { ProjectEmployee } from '../../api/projectEmployees';
import { CheckList } from '../../components/ui/CheckList';
import { Modal } from '../../components/ui/Modal';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useProjectEmployees, useSetProjectEmployees } from '../../hooks/useProjectEmployees';

/** Which employees work on this project. The others don't see it. */
export function EmployeesDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const employees = useProjectEmployees(projectId);
  if (employees.isSuccess && !employees.isFetching) return <Choose projectId={projectId} employees={employees.data} onClose={onClose} />;
  return (
    <Modal title={t('Employees of this project')} onClose={onClose}>
      {employees.isError ? <ErrorState error={employees.error} onRetry={() => void employees.refetch()} /> : <LoadingState label={t('Loading employees…')} />}
    </Modal>
  );
}

function Choose({ projectId, employees, onClose }: { projectId: string; employees: ProjectEmployee[]; onClose: () => void }) {
  const save = useSetProjectEmployees(projectId);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(employees.filter((e) => e.on_project).map((e) => e.id)));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await save.mutateAsync([...chosen]);
      onClose();
    } catch {
      // shown below
    }
  }

  return (
    <Modal title={t('Employees of this project')} onClose={onClose} onSubmit={submit} submitLabel={save.isPending ? t('Saving…') : t('Save')} submitDisabled={save.isPending || employees.length === 0}>
      <p className="mt-0 mb-3 text-sm text-muted">{t('Only the employees you select see this project and can check in. The attendance already recorded is kept.')}</p>
      <CheckList label={t('Employees')} items={employees} chosen={chosen} onChange={setChosen} empty={t('Your company has no employees yet. The company admin adds them in “Team”.')} />
      {save.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(save.error)}</p>}
    </Modal>
  );
}
