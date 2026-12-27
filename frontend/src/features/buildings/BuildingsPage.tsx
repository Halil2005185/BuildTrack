import { t } from '../../i18n';
import { Rich } from '../../i18n/rich';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Building2, FileBox, Pencil, Plus, Trash2 } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { useLayout } from '../../app/layoutContext';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { IfcFileField } from '../../components/ui/IfcFileField';
import { Modal } from '../../components/ui/Modal';
import { PageIntro } from '../../components/ui/PageIntro';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useCanEdit } from '../../hooks/useCanEdit';
import { useImportBuildings } from '../../hooks/useModels';
import { useProject } from '../../hooks/useProjects';
import { useCreateBuilding, useDeleteBuilding, useStages, useUpdateBuilding } from '../../hooks/useStages';
import { buildingProgress, floorRange, siteSize } from '../../utils/floors';
import { formatCurrency } from '../../utils/format';
import { ifcFileProblem } from '../../utils/ifcFile';
import type { Building } from '../../types/stage';

// The buildings of a site: how many buildings, and the floors and basements of each one.
// Each building has its own project management (stages, floors, schedule): "Open" goes there.
export function BuildingsPage() {
  const { projectId } = useParams();
  const { goTo } = useLayout();
  const navigate = useNavigate();
  const canEdit = useCanEdit();
  const project = useProject(projectId);
  const stages = useStages(projectId);
  const deleteBuilding = useDeleteBuilding(projectId ?? '');
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<Building | null>(null);
  const [deleting, setDeleting] = useState<Building | null>(null);

  if (project.isPending || stages.isPending) {
    return <div className="flex flex-col gap-5"><PageIntro eyebrow={t('BUILDINGS')} title={t('Buildings')} /><LoadingState label={t('Loading buildings…')} /></div>;
  }
  if (project.isError || stages.isError) {
    return (
      <div className="flex flex-col gap-5">
        <PageIntro eyebrow={t('BUILDINGS')} title={t('Buildings')} />
        <ErrorState error={project.error ?? stages.error} onRetry={() => { void project.refetch(); void stages.refetch(); }} />
      </div>
    );
  }

  const site = project.data;
  const buildings = stages.data.buildings;
  const spentOn = (building: Building) => stages.data.stages.filter((stage) => stage.building_id === building.id).reduce((sum, stage) => sum + stage.spent, 0);
  const addButton = canEdit && (
    <div className="flex flex-wrap justify-end gap-2">
      <Button size="sm" icon={<FileBox size={14} aria-hidden />} onClick={() => setImportOpen(true)}>{t('Add from IFC file')}</Button>
      <Button variant="primary" size="sm" icon={<Plus size={14} aria-hidden />} onClick={() => setAddOpen(true)}>{t('Add buildings')}</Button>
    </div>
  );

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow={t('BUILDINGS')}
        title={site.name}
        subtitle={buildings.length > 0 ? `${site.location || '—'} · ${siteSize(site)}` : site.location || undefined}
        action={buildings.length > 0 && (
          <Button icon={<ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden />} onClick={() => goTo('management', site.id)}>{t('Next: stages & floors')}</Button>
        )}
      />

      <Panel
        title={t('Buildings of this site')}
        description={t('Add each building with its floors. Each building gets the standard stages and has its own project management: click “Open” to manage its stages and tick its floors.')}
        action={buildings.length > 0 ? addButton : undefined}
      >
        {buildings.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-line px-4 py-10 text-center">
            <Building2 size={28} className="text-muted" aria-hidden />
            <p className="m-0 text-sm font-semibold text-primary">{t('This site has no buildings yet')}</p>
            <p className="m-0 max-w-md text-xs text-muted">{t('How many buildings are on the site, and how many floors does each one have? Add them yourself, or upload the site\'s IFC file to add them with their floors and 3D model.')}</p>
            {addButton}
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-sm text-primary [&_td]:border-b [&_td]:border-line [&_td]:px-2 [&_td]:py-3 [&_th]:border-b [&_th]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_th]:text-start [&_th]:text-[10px] [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted">
              <thead>
                <tr><th>#</th><th>{t('BUILDING')}</th><th>{t('FLOORS')}</th><th>{t('BASEMENTS')}</th><th>{t('FLOOR RANGE')}</th><th>{t('PROGRESS')}</th><th /></tr>
              </thead>
              <tbody>
                {buildings.map((building, index) => {
                  const progress = buildingProgress(building.id, stages.data.stages);
                  return (
                    <tr key={building.id}>
                      <td className="font-mono text-xs text-muted">{index + 1}</td>
                      <td className="font-semibold">{building.name}</td>
                      <td className="font-mono tabular-nums">{building.floors}</td>
                      <td className="font-mono tabular-nums">{building.basements}</td>
                      <td className="whitespace-nowrap text-xs text-muted">{floorRange(building)}</td>
                      <td className="min-w-28">
                        <div className="mb-1.5 font-mono text-xs tabular-nums">{progress}%</div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full border border-track-border bg-track"><div className="h-full rounded-full bg-blue" style={{ width: `${progress}%` }} /></div>
                      </td>
                      <td>
                        {!canEdit && (
                          <div className="flex justify-end">
                            <Button size="sm" variant="primary" icon={<ArrowRight size={14} className="rtl:-scale-x-100" aria-hidden />} onClick={() => navigate(`/projects/${site.id}/management/${building.id}`)}>{t('Open')}</Button>
                          </div>
                        )}
                        {canEdit && (
                          <div className="flex justify-end gap-1.5">
                            <Button size="sm" variant="primary" icon={<ArrowRight size={14} className="rtl:-scale-x-100" aria-hidden />} onClick={() => navigate(`/projects/${site.id}/management/${building.id}`)}>{t('Open')}</Button>
                            <Button size="sm" aria-label={t('Edit {0}', building.name)} title={t('Edit building')} onClick={() => setEditing(building)}><Pencil size={14} aria-hidden /></Button>
                            <Button size="sm" variant="danger" aria-label={t('Delete {0}', building.name)} title={t('Delete building')} onClick={() => setDeleting(building)}><Trash2 size={14} aria-hidden /></Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-3 mb-0 text-xs text-muted">{t('Floors = above ground, the ground floor included. Floor names: B2, B1 (basements), Ground, Floor 1, Floor 2…')}</p>
          </div>
        )}
      </Panel>

      {addOpen && <AddBuildingsDialog projectId={site.id} buildings={buildings} onClose={() => setAddOpen(false)} />}
      {importOpen && <ImportDialog projectId={site.id} onClose={() => setImportOpen(false)} />}
      {editing && <EditBuildingDialog projectId={site.id} building={editing} onClose={() => setEditing(null)} />}
      {deleting && spentOn(deleting) > 0 && (
        <Modal title={t('Delete building')} onClose={() => setDeleting(null)}>
          <p className="m-0 text-sm"><Rich text="{0} has {1} of recorded costs, so it can’t be deleted: the money would be missing in the project. If the costs are wrong, delete them first." values={[<strong>{deleting.name}</strong>, formatCurrency(spentOn(deleting))]} /></p>
          <div className="mt-4 flex justify-end"><Button variant="primary" onClick={() => navigate(`/projects/${site.id}/management/${deleting.id}`)}>{t('Open the building')}</Button></div>
        </Modal>
      )}
      {deleting && spentOn(deleting) === 0 && (
        <ConfirmDialog
          title={t('Delete building')}
          isPending={deleteBuilding.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteBuilding.mutateAsync(deleting.id);
            setDeleting(null);
          }}
        >
          <p><Rich text="Delete the building {0}?" values={[<strong>{deleting.name}</strong>]} /></p>
          <p className="text-xs text-muted">{t('Its stages and finished floors are deleted too. Reports about its stages are kept and marked “General”. This cannot be undone.')}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

const fieldClass = 'flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary';

// Names for several new buildings: "Building 1", "Building 2", ... skipping names already used.
function makeNames(prefix: string, count: number, buildings: Building[]): string[] {
  const used = buildings.map((b) => b.name.toLowerCase());
  const names: string[] = [];
  let number = 1;
  while (names.length < count) {
    const name = `${prefix} ${number}`;
    if (!used.includes(name.toLowerCase())) names.push(name);
    number++;
  }
  return names;
}

// Add one building, or several buildings with the same floors at once.
function AddBuildingsDialog({ projectId, buildings, onClose }: { projectId: string; buildings: Building[]; onClose: () => void }) {
  const createBuilding = useCreateBuilding(projectId);
  const [count, setCount] = useState(1);
  const [name, setName] = useState(t('Building {0}', buildings.length + 1));   // when adding one
  const [prefix, setPrefix] = useState(t('Building'));                       // when adding several
  const [floors, setFloors] = useState(1);
  const [basements, setBasements] = useState(0);
  const [added, setAdded] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const names = count > 1 ? makeNames(prefix.trim() || t('Building'), count, buildings) : [name.trim()];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSaving(true);
    // Add them one by one; if one fails, stop and show why.
    for (let i = added; i < names.length; i++) {
      try {
        await createBuilding.mutateAsync({ name: names[i], floors, basements });
        setAdded(i + 1);
      } catch (caught) {
        setError(getErrorMessage(caught));
        setSaving(false);
        return;
      }
    }
    onClose();
  }

  const label = saving ? t('Adding {0} of {1}…', added + 1, names.length) : count > 1 ? t('Add {0} buildings', count) : t('Add building');

  return (
    <Modal title={t('Add buildings')} onClose={onClose} onSubmit={submit} submitLabel={label} submitDisabled={saving}>
      <div className="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        <label className={fieldClass}>
          <span>{t('How many buildings?')}</span>
          <input autoFocus type="number" min="1" max="50" step="1" required disabled={added > 0} value={count} onChange={(e) => { setCount(Number(e.target.value)); setError(''); }} />
        </label>
        {count > 1 ? (
          <label className={fieldClass}>
            <span>{t('Names start with')}</span>
            <input required maxLength={90} disabled={added > 0} value={prefix} onChange={(e) => { setPrefix(e.target.value); setError(''); }} placeholder={t('e.g. Building, Villa, Tower')} />
          </label>
        ) : (
          <label className={fieldClass}>
            <span>{t('Building name')}</span>
            <input required maxLength={100} disabled={added > 0} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder={t('e.g. Tower A')} />
          </label>
        )}
        <label className={fieldClass}>
          <span>{t('Floors (ground floor included)')}</span>
          <input type="number" min="1" max="200" step="1" required value={floors} onChange={(e) => { setFloors(Number(e.target.value)); setError(''); }} />
        </label>
        <label className={fieldClass}>
          <span>{t('Basements')}</span>
          <input type="number" min="0" max="10" step="1" required value={basements} onChange={(e) => { setBasements(Number(e.target.value)); setError(''); }} />
        </label>
      </div>
      {count > 1 && (
        <p className="mt-3 mb-0 text-xs text-muted">
          {t('Adds: {0}. Each gets the standard stages and can be changed afterwards.', names.slice(0, 4).join(', ') + (names.length > 4 ? `, … ${names[names.length - 1]}` : ''))}
        </p>
      )}
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}

// Adds the buildings found in an IFC file, each with its floors, basements and 3D model.
function ImportDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const importBuildings = useImportBuildings();
  const [file, setFile] = useState<File | null>(null);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return setError(t('Choose a file first.'));
    setError('');
    setPercent(0);
    try {
      await importBuildings.mutateAsync({ projectId, file, onProgress: setPercent });
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  const label = !importBuildings.isPending ? t('Add the buildings') : percent < 100 ? t('Uploading {0}%', percent) : t('Reading the buildings…');

  return (
    <Modal title={t('Add from IFC file')} onClose={() => { if (!importBuildings.isPending) onClose(); }} onSubmit={submit} submitLabel={label} submitDisabled={importBuildings.isPending}>
      <IfcFileField label={t('IFC file')} hint={t('From Revit, ArchiCAD, Tekla, …')} file={file} disabled={importBuildings.isPending}
        onChange={(chosen) => { const problem = chosen ? ifcFileProblem(chosen) : ''; setError(problem); setFile(problem ? null : chosen); }} />
      <p className="mt-3 mb-0 text-xs leading-normal text-muted">{t('Every building in the file is added with its floors and basements. You can change them afterwards.')}</p>
      {error && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}

export function EditBuildingDialog({ projectId, building, onClose }: { projectId: string; building: Building; onClose: () => void }) {
  const updateBuilding = useUpdateBuilding(projectId);
  const [name, setName] = useState(building.name);
  const [floors, setFloors] = useState(building.floors);
  const [basements, setBasements] = useState(building.basements);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await updateBuilding.mutateAsync({ buildingId: building.id, data: { name: name.trim(), floors, basements } });
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  const removesFloors = floors < building.floors || basements < building.basements;

  return (
    <Modal title={t('Edit building · {0}', building.name)} onClose={onClose} onSubmit={submit} submitLabel={updateBuilding.isPending ? t('Saving…') : t('Save changes')} submitDisabled={updateBuilding.isPending}>
      <div className="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        <label className={`col-span-full max-sm:col-auto ${fieldClass}`}>
          <span>{t('Building name')}</span>
          <input autoFocus required maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} />
        </label>
        <label className={fieldClass}>
          <span>{t('Floors (ground floor included)')}</span>
          <input type="number" min="1" max="200" step="1" required value={floors} onChange={(e) => { setFloors(Number(e.target.value)); setError(''); }} />
        </label>
        <label className={fieldClass}>
          <span>{t('Basements')}</span>
          <input type="number" min="0" max="10" step="1" required value={basements} onChange={(e) => { setBasements(Number(e.target.value)); setError(''); }} />
        </label>
      </div>
      {removesFloors && <p className="mt-3 mb-0 rounded-md border border-danger-border bg-danger-light px-3 py-2 text-xs text-danger">{t('Removed floors lose their finished ticks.')}</p>}
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
