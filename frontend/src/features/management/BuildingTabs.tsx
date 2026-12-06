import { useState, type FormEvent } from 'react';
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';
import { getErrorMessage } from '../../api/client';
import { useCreateBuilding, useDeleteBuilding, useUpdateBuilding } from '../../hooks/useStages';
import { floorLabel } from '../../utils/floors';
import type { Building, BuildingInput, Stage } from '../../types/stage';

interface BuildingTabsProps {
  projectId: string;
  buildings: Building[];
  stages: Stage[];
  selectedId: string;
  onSelect: (buildingId: string) => void;
  canEdit: boolean;
}

// How much of this building is finished: ticked floors of all its stages (site stages not counted).
function buildingProgress(building: Building, stages: Stage[]): number {
  let done = 0;
  let total = 0;
  for (const stage of stages) {
    for (const floor of stage.floors) {
      if (floor.buildingId !== building.id) continue;
      total++;
      if (floor.isDone) done++;
    }
  }
  return total ? Math.round((done / total) * 100) : 0;
}

// "B2 to Floor 9 · 12 floors"
function floorRange(building: Building): string {
  const lowest = floorLabel(-building.basements);
  const highest = floorLabel(building.floors - 1);
  const count = building.floors + building.basements;
  const range = lowest === highest ? lowest : `${lowest} to ${highest}`;
  return `${range} · ${count} ${count === 1 ? 'floor' : 'floors'}`;
}

// The buildings of the site as tabs. The stage table below shows the floors of the selected building.
export function BuildingTabs({ projectId, buildings, stages, selectedId, onSelect, canEdit }: BuildingTabsProps) {
  const createBuilding = useCreateBuilding(projectId);
  const updateBuilding = useUpdateBuilding(projectId);
  const deleteBuilding = useDeleteBuilding(projectId);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Building | null>(null);
  const [deleting, setDeleting] = useState<Building | null>(null);
  const selected = buildings.find((b) => b.id === selectedId);

  return (
    <div className="mb-4 rounded-md border border-line bg-surface-subtle p-3">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Buildings">
        {buildings.map((building) => {
          const isSelected = building.id === selectedId;
          return (
            <button
              key={building.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelect(building.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold ${isSelected ? 'border-blue bg-blue-light text-blue' : 'border-line bg-surface text-primary hover:bg-surface-subtle'}`}
            >
              <Building2 size={14} aria-hidden />
              {building.name}
              <span className="font-mono font-normal tabular-nums opacity-80">{buildingProgress(building, stages)}%</span>
            </button>
          );
        })}
        {canEdit && (
          <Button size="sm" icon={<Plus size={14} aria-hidden />} onClick={() => setAddOpen(true)}>Add building</Button>
        )}
      </div>

      {selected && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span><strong className="text-primary">{selected.name}</strong> · {floorRange(selected)}</span>
          {canEdit && (
            <span className="ml-auto flex gap-1.5">
              <Button size="sm" icon={<Pencil size={13} aria-hidden />} onClick={() => setEditing(selected)}>Edit building</Button>
              {buildings.length > 1 && (
                <Button size="sm" variant="danger" aria-label={`Delete ${selected.name}`} title="Delete building" onClick={() => setDeleting(selected)}><Trash2 size={14} aria-hidden /></Button>
              )}
            </span>
          )}
        </div>
      )}

      {addOpen && (
        <BuildingDialog
          title="Add building"
          submitLabel="Add building"
          note="The new building gets every stage of the site, with all floors unfinished."
          initial={{ name: `Building ${buildings.length + 1}`, floors: 1, basements: 0 }}
          isPending={createBuilding.isPending}
          onClose={() => setAddOpen(false)}
          onSave={async (data) => {
            const building = await createBuilding.mutateAsync(data);
            onSelect(building.id);
            setAddOpen(false);
          }}
        />
      )}
      {editing && (
        <BuildingDialog
          title={`Edit building · ${editing.name}`}
          submitLabel="Save changes"
          note="If you remove floors, the ticks on those floors are deleted."
          initial={{ name: editing.name, floors: editing.floors, basements: editing.basements }}
          isPending={updateBuilding.isPending}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            await updateBuilding.mutateAsync({ buildingId: editing.id, data });
            setEditing(null);
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete building"
          isPending={deleteBuilding.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteBuilding.mutateAsync(deleting.id);
            setDeleting(null);
          }}
        >
          <p>Delete the building <strong>{deleting.name}</strong>?</p>
          <p className="text-xs text-muted">All the finished floors recorded for this building are deleted too. Costs and reports stay with the site. This cannot be undone.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

const dialogField = 'flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary';

// One dialog used for both "Add building" and "Edit building".
function BuildingDialog({ title, submitLabel, note, initial, isPending, onClose, onSave }: {
  title: string;
  submitLabel: string;
  note: string;
  initial: BuildingInput;
  isPending: boolean;
  onClose: () => void;
  onSave: (data: BuildingInput) => Promise<void>;
}) {
  const [name, setName] = useState(initial.name);
  const [floors, setFloors] = useState(initial.floors);
  const [basements, setBasements] = useState(initial.basements);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await onSave({ name: name.trim(), floors, basements });
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <Modal title={title} onClose={onClose} onSubmit={submit} submitLabel={isPending ? 'Saving…' : submitLabel} submitDisabled={isPending}>
      <p className="mt-0 mb-3.5 text-xs text-muted">{note}</p>
      <div className="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        <label className={`col-span-full max-sm:col-auto ${dialogField}`}>
          <span>Building name</span>
          <input autoFocus required maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="e.g. Tower A, Villa 3" />
        </label>
        <label className={dialogField}>
          <span>Floors (ground floor included)</span>
          <input type="number" min="1" max="200" step="1" required value={floors} onChange={(e) => { setFloors(Number(e.target.value)); setError(''); }} />
        </label>
        <label className={dialogField}>
          <span>Basements</span>
          <input type="number" min="0" max="10" step="1" required value={basements} onChange={(e) => { setBasements(Number(e.target.value)); setError(''); }} />
        </label>
      </div>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
