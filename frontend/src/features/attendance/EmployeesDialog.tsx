import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../api/client';
import { getProjectEmployeeIds } from '../../api/projectEmployees';
import { Pager } from '../../components/list/Pager';
import { SearchField } from '../../components/list/SearchField';
import { Modal } from '../../components/ui/Modal';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useEmployeesOnProject, useProjectEmployees, useSetProjectEmployees } from '../../hooks/useProjectEmployees';
import { t } from '../../i18n';
import { FIRST_PAGE } from '../../types/page';

/** Which employees work on this project. The others don't see it. */
export function EmployeesDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const now = useEmployeesOnProject(projectId);
  if (now.isSuccess && !now.isFetching) return <Choose projectId={projectId} now={now.data} onClose={onClose} />;
  return (
    <Modal title={t('Employees of this project')} onClose={onClose}>
      {now.isError ? <ErrorState error={now.error} onRetry={() => void now.refetch()} /> : <LoadingState label={t('Loading employees…')} />}
    </Modal>
  );
}

function Choose({ projectId, now, onClose }: { projectId: string; now: string[]; onClose: () => void }) {
  const save = useSetProjectEmployees(projectId);
  const [query, setQuery] = useState(FIRST_PAGE);
  const employees = useProjectEmployees(projectId, query);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(now));
  const [error, setError] = useState('');
  const page = employees.data?.employees ?? [];
  const nobody = employees.isSuccess && employees.data.total === 0 && !query.search;

  function choose(ids: string[], on: boolean) {
    setChosen((before) => {
      const next = new Set(before);
      for (const id of ids) if (on) next.add(id); else next.delete(id);
      return next;
    });
  }

  /** Everyone who matches the search, on all pages. */
  async function chooseAll(on: boolean) {
    setError('');
    try {
      choose(await getProjectEmployeeIds(projectId, { search: query.search }), on);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await save.mutateAsync([...chosen]);
      onClose();
    } catch {
      // shown below
    }
  }

  const row = 'flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm text-primary hover:bg-surface-subtle';
  const box = 'size-4 shrink-0 accent-brand';
  return (
    <Modal title={t('Employees of this project')} onClose={onClose} onSubmit={submit} submitLabel={save.isPending ? t('Saving…') : t('Save')} submitDisabled={save.isPending || nobody}>
      <p className="mt-0 mb-3 text-sm text-muted">{t('Only the employees you select see this project and can check in. The attendance already recorded is kept.')}</p>
      {employees.isPending ? <LoadingState label={t('Loading employees…')} />
        : employees.isError ? <ErrorState error={employees.error} onRetry={() => void employees.refetch()} />
        : nobody ? <p className="m-0 text-sm text-muted">{t('Your company has no employees yet. The company admin adds them in “Team”.')}</p> : (
          <>
            <SearchField label={t('Search by name')} value={query.search} onSearch={(search) => setQuery({ ...query, page: 1, search: search || undefined })} className="mb-2 w-full" />
            <fieldset className="m-0 min-w-0 rounded-md border border-line p-0">
              <legend className="sr-only">{t('Employees')}</legend>
              <label className={`${row} border-b border-line bg-surface-subtle font-semibold`}>
                <input type="checkbox" className={box} checked={page.length > 0 && chosen.size >= employees.data.total && page.every((person) => chosen.has(person.id))} onChange={(event) => void chooseAll(event.target.checked)} />
                <span>{query.search ? t('All who match ({0})', employees.data.total) : t('All')}</span>
                <span className="ms-auto text-xs font-normal text-muted">{t('Selected: {0}', chosen.size)}</span>
              </label>
              <div className="max-h-64 overflow-y-auto">
                {page.map((person) => (
                  <label key={person.id} className={row}>
                    <input type="checkbox" className={box} checked={chosen.has(person.id)} onChange={(event) => choose([person.id], event.target.checked)} />
                    <span className="min-w-0 break-words">{person.name}</span>
                  </label>
                ))}
                {page.length === 0 && <p className="m-0 p-3 text-sm text-muted">{t('Nothing matches.')}</p>}
              </div>
            </fieldset>
            <Pager query={query} total={employees.data.total} onChange={(changes) => setQuery({ ...query, page: 1, ...changes } as typeof query)} />
          </>
        )}
      {(error || save.isError) && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{error || getErrorMessage(save.error)}</p>}
    </Modal>
  );
}
