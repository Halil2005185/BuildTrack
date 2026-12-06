import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, GripVertical, Lock, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { getErrorMessage } from '../../api/client';
import { useAddCost, useCreateStage, useDeleteStage, useReorderStages, useSetAllFloors, useSetFloor, useUpdateStage } from '../../hooks/useStages';
import { useSlideOnReorder } from '../../hooks/useSlideOnReorder';
import { formatCurrency, formatDate } from '../../utils/format';
import { floorLabel } from '../../utils/floors';
import type { Building, Stage, StageFloor, StageStatus } from '../../types/stage';

interface StageTableProps {
  projectId: string;
  stages: Stage[];
  /** The building picked in the building tabs: its floors are shown. */
  building: Building | null;
  /** Manage stages: add, edit, delete, reorder. */
  canEdit: boolean;
  /** Record work: tick floors, add costs (also employees). */
  canRecordWork: boolean;
  /** Default dates offered when adding a stage. */
  projectStart: string;
  projectEnd: string;
  /** A stage clicked in the Schedule: scroll to it and highlight it. */
  selectedStage?: { stageId: string; clickedAt: number } | null;
}

export function StageTable({ projectId, stages, building, canEdit, canRecordWork, projectStart, projectEnd, selectedStage }: StageTableProps) {
  const setFloor = useSetFloor(projectId);
  const setAllFloors = useSetAllFloors(projectId);
  const addCost = useAddCost(projectId);
  const updateStage = useUpdateStage(projectId);
  const createStage = useCreateStage(projectId);
  const deleteStage = useDeleteStage(projectId);
  const reorderStages = useReorderStages(projectId);
  const [addOpen, setAddOpen] = useState(false);

  // Rows slide to their new place when the order changes (see hooks/useSlideOnReorder.ts).
  const rememberRow = useSlideOnReorder(stages.map((s) => s.id).join(','));
  const rows = useRef(new Map<string, HTMLTableRowElement>());
  const [highlightId, setHighlightId] = useState<string | null>(null);

  // Keep each row for the animation, and for scrolling to it from the Schedule.
  function keepRow(key: string, row: HTMLTableRowElement | null) {
    rememberRow(key, row);
    if (row) rows.current.set(key, row);
    else rows.current.delete(key);
  }

  // Highlight a stage's row in light blue for a moment.
  function highlight(stageId: string, duration: number) {
    setHighlightId(stageId);
    setTimeout(() => setHighlightId((current) => (current === stageId ? null : current)), duration);
  }

  // When a stage is clicked in the Schedule: scroll to its row and highlight it.
  useEffect(() => {
    if (!selectedStage) return;
    const row = rows.current.get(selectedStage.stageId);
    if (!row) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    highlight(selectedStage.stageId, 2000);
  }, [selectedStage]);

  // Save a new order (used by the arrows and by drag and drop), with the animation.
  function saveOrder(ids: string[], movedId: string) {
    highlight(movedId, 1200);
    setError('');
    reorderStages.mutate(ids, { onError });
  }

  // ↑ / ↓ arrows: swap the stage with the one above or below it.
  function moveOneStep(stage: Stage, direction: 'up' | 'down') {
    const ids = stages.map((s) => s.id);
    const from = ids.indexOf(stage.id);
    const to = direction === 'up' ? from - 1 : from + 1;
    if (to < 0 || to >= ids.length) return;
    ids[from] = ids[to];
    ids[to] = stage.id;
    saveOrder(ids, stage.id);
  }

  // Drag and drop: the stage being dragged, and the stage it is over.
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [deletingStage, setDeletingStage] = useState<Stage | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [costStage, setCostStage] = useState<Stage | null>(null);
  const [editStage, setEditStage] = useState<Stage | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const onError = (caught: unknown) => { setNotice(''); setError(getErrorMessage(caught)); };

  // Drop the dragged stage on the target stage's place, then save the new order.
  function dropOn(target: Stage) {
    const dragged = draggedId;
    setDraggedId(null);
    setDropTargetId(null);
    if (!dragged || dragged === target.id) return;

    const ids = stages.map((s) => s.id);
    const from = ids.indexOf(dragged);
    const to = ids.indexOf(target.id);
    ids.splice(from, 1);          // take it out
    ids.splice(to, 0, dragged);   // put it in the new place
    saveOrder(ids, dragged);
  }

  // Where to draw the drop line: under the target when moving down, above it when moving up.
  function dropLine(stage: Stage): 'above' | 'below' | null {
    if (!draggedId || dropTargetId !== stage.id || draggedId === stage.id) return null;
    const from = stages.findIndex((s) => s.id === draggedId);
    const to = stages.findIndex((s) => s.id === stage.id);
    return from < to ? 'below' : 'above';
  }

  // The floors of a stage to show: the selected building's floors, or the one row of a site stage.
  function visibleFloors(stage: Stage): StageFloor[] {
    if (stage.is_site) return stage.floors;
    return stage.floors.filter((f) => f.buildingId === building?.id);
  }

  // Tick / untick one floor (or the one checkbox of a site stage).
  function changeFloor(stage: Stage, floor: StageFloor, isDone: boolean) {
    setError('');
    setNotice('');
    setFloor.mutate({ stageId: stage.id, buildingId: floor.buildingId, floorNumber: floor.floor, isDone }, { onError });
  }

  // "Mark all finished" (isDone = true) or "Clear" (isDone = false), for the selected building.
  // The server skips floors the rules don't allow; tell the user how many.
  function markAll(stage: Stage, isDone: boolean) {
    setError('');
    setNotice('');
    setAllFloors.mutate({ stageId: stage.id, buildingId: building?.id ?? null, isDone }, {
      onError,
      onSuccess: (result) => {
        if (result.skipped === 0) return;
        const reason = isDone
          ? 'the main stages on them are not finished yet'
          : 'later work on them is still ticked';
        setNotice(`${stage.nameEn}: ${result.skipped} floor(s) skipped because ${reason}.`);
      },
    });
  }

  return (
    <>
      {(error || notice || canEdit) && (
        <div className="mb-3 flex items-center gap-3">
          {error && <p className="m-0 text-xs text-danger" role="alert">{error}</p>}
          {!error && notice && <p className="m-0 text-xs text-muted" role="status">{notice}</p>}
          {canEdit && <Button size="sm" variant="primary" className="ml-auto" icon={<Plus size={14} aria-hidden />} onClick={() => setAddOpen(true)}>Add stage</Button>}
        </div>
      )}
      <div className="w-full overflow-x-auto">
        <table className="min-w-[1020px] w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_td]:px-2 [&_td]:py-2.5 [&_th]:text-left [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-right [&_.arabic-name]:mt-1 [&_.arabic-name]:block [&_.arabic-name]:text-xs [&_.arabic-name]:text-muted [&_.arabic-name]:[direction:rtl] [&_.arabic-name]:text-left">
          <thead><tr><th>#</th><th>STAGE</th><th>DATES</th><th className="text-right">SPENT</th><th>PROGRESS</th><th className="text-right">PLANNED</th><th>STATUS</th><th /></tr></thead>
          <tbody>
            {stages.length === 0 && <tr><td colSpan={8} className="text-center text-muted">This project has no stages yet.</td></tr>}
            {stages.map((stage, index) => {
              const isExpanded = expandedId === stage.id;
              return (
                <StageRow
                  key={stage.id}
                  stage={stage}
                  floors={visibleFloors(stage)}
                  buildingName={building?.name ?? ''}
                  canEdit={canEdit}
                  canRecordWork={canRecordWork}
                  isExpanded={isExpanded}
                  bulkPending={setAllFloors.isPending && setAllFloors.variables?.stageId === stage.id}
                  onToggle={() => setExpandedId(isExpanded ? null : stage.id)}
                  onFloorChange={(floor, isDone) => changeFloor(stage, floor, isDone)}
                  onSetAll={(isDone) => markAll(stage, isDone)}
                  onAddCost={() => setCostStage(stage)}
                  onEdit={() => setEditStage(stage)}
                  onDelete={() => { setError(''); setDeletingStage(stage); }}
                  deletePending={deleteStage.isPending && deleteStage.variables === stage.id}
                  isFirst={index === 0}
                  isLast={index === stages.length - 1}
                  onMove={(direction) => moveOneStep(stage, direction)}
                  isHighlighted={highlightId === stage.id}
                  keepRow={keepRow}
                  isDragging={draggedId === stage.id}
                  dropLine={dropLine(stage)}
                  onDragStart={() => setDraggedId(stage.id)}
                  onDragOver={() => setDropTargetId(stage.id)}
                  onDrop={() => dropOn(stage)}
                  onDragEnd={() => { setDraggedId(null); setDropTargetId(null); }}
                />
              );
            })}
          </tbody>
        </table>
      </div>
      {costStage && (
        <AddCostDialog
          stage={costStage}
          isPending={addCost.isPending}
          onClose={() => setCostStage(null)}
          onSave={async (amount, note) => {
            await addCost.mutateAsync({ stageId: costStage.id, data: { amount, ...(note ? { note } : {}) } });
            setCostStage(null);
          }}
        />
      )}
      {editStage && (
        <StageDialog
          title={`Edit stage · ${editStage.nameEn}`}
          submitLabel="Save changes"
          initial={{
            nameEn: editStage.nameEn,
            nameAr: editStage.nameAr,
            isMain: editStage.is_main,
            isSite: editStage.is_site,
            startDate: editStage.start_date,
            endDate: editStage.end_date,
          }}
          canChangeSite={false}
          isPending={updateStage.isPending}
          onClose={() => setEditStage(null)}
          onSave={async (form) => {
            // A stage can't switch between site stage and floor stage after it is created.
            const data = { nameEn: form.nameEn, nameAr: form.nameAr, isMain: form.isMain, startDate: form.startDate, endDate: form.endDate };
            await updateStage.mutateAsync({ stageId: editStage.id, data });
            setEditStage(null);
          }}
        />
      )}
      {deletingStage && (
        <ConfirmDialog
          title="Delete stage"
          isPending={deleteStage.isPending}
          onClose={() => setDeletingStage(null)}
          onConfirm={async () => {
            await deleteStage.mutateAsync(deletingStage.id);
            setDeletingStage(null);
          }}
        >
          <p>Delete the stage <strong>{deletingStage.nameEn}</strong>{deletingStage.nameAr && <span className="text-muted"> ({deletingStage.nameAr})</span>}?</p>
          {(deletingStage.doneFloors > 0 || deletingStage.spent > 0) && (
            <p className="rounded-md border border-danger-border bg-danger-light px-3 py-2 text-xs text-danger">
              This also deletes {[
                deletingStage.doneFloors > 0 && `${deletingStage.doneFloors} finished floor${deletingStage.doneFloors === 1 ? '' : 's'}`,
                deletingStage.spent > 0 && `${formatCurrency(deletingStage.spent)} of recorded costs`,
              ].filter(Boolean).join(' and ')}.
            </p>
          )}
          <p className="text-xs text-muted">Reports linked to this stage are kept and marked “General”. This cannot be undone.</p>
        </ConfirmDialog>
      )}
      {addOpen && (
        <StageDialog
          title="Add stage"
          submitLabel="Add stage"
          note="The stage is added at the end of the list with every floor of every building unfinished. You can move it up afterwards."
          initial={{ nameEn: '', nameAr: '', isMain: false, isSite: false, startDate: projectStart, endDate: projectEnd }}
          canChangeSite
          isPending={createStage.isPending}
          onClose={() => setAddOpen(false)}
          onSave={async (form) => {
            await createStage.mutateAsync(form);
            setAddOpen(false);
          }}
        />
      )}
    </>
  );
}

const statusStyles: Record<StageStatus, string> = {
  COMPLETE: 'border-success-border bg-success-light text-success',
  BEHIND: 'border-danger-border bg-danger-light text-danger',
  ON_TRACK: 'border-blue-border bg-blue-light text-blue',
  NOT_STARTED: 'border-line bg-surface text-muted',
};

function statusLabel(stage: Stage): string {
  switch (stage.status) {
    case 'COMPLETE': return 'Complete';
    case 'BEHIND': return 'Behind';
    case 'ON_TRACK': return stage.progress > 0 ? 'In progress' : 'On track';
    default: return 'Not started';
  }
}

function StageRow({ stage, floors, buildingName, canEdit, canRecordWork, isExpanded, bulkPending, onToggle, onFloorChange, onSetAll, onAddCost, onEdit, onDelete, deletePending, isFirst, isLast, onMove, isHighlighted, keepRow, isDragging, dropLine, onDragStart, onDragOver, onDrop, onDragEnd }: {
  stage: Stage;
  /** The floors shown when the row is opened (the selected building's floors). */
  floors: StageFloor[];
  buildingName: string;
  canEdit: boolean;
  canRecordWork: boolean;
  isExpanded: boolean;
  bulkPending: boolean;
  onToggle: () => void;
  onFloorChange: (floor: StageFloor, isDone: boolean) => void;
  onSetAll: (isDone: boolean) => void;
  onAddCost: () => void;
  onEdit: () => void;
  onDelete: () => void;
  deletePending: boolean;
  isFirst: boolean;
  isLast: boolean;
  onMove: (direction: 'up' | 'down') => void;
  isHighlighted: boolean;
  keepRow: (key: string, row: HTMLTableRowElement | null) => void;
  isDragging: boolean;
  dropLine: 'above' | 'below' | null;
  onDragStart: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
}) {
  // The row can only be dragged while the mouse is held on the ⠿ handle,
  // so clicking checkboxes and buttons in the row never starts a drag.
  const [handleHeld, setHandleHeld] = useState(false);

  let rowClass = 'transition-colors duration-700';
  if (isHighlighted) rowClass += ' bg-blue-light';
  if (isDragging) rowClass = 'opacity-40';
  if (dropLine === 'above') rowClass = 'shadow-[inset_0_2px_0_var(--color-blue)]';
  if (dropLine === 'below') rowClass = 'shadow-[inset_0_-2px_0_var(--color-blue)]';

  const doneHere = floors.filter((f) => f.isDone).length;
  const arrow = 'grid h-5 w-5 cursor-pointer place-items-center rounded border-0 bg-transparent p-0 text-muted hover:bg-surface-subtle hover:text-primary disabled:cursor-not-allowed disabled:opacity-30';
  return (
    <>
      <tr
        ref={(row) => keepRow(stage.id, row)}
        className={rowClass}
        draggable={canEdit && handleHeld}
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', stage.id); // needed for Firefox
          onDragStart();
        }}
        onDragOver={(event) => {
          event.preventDefault(); // allow dropping here
          onDragOver();
        }}
        onDrop={(event) => {
          event.preventDefault();
          onDrop();
        }}
        onDragEnd={() => {
          setHandleHeld(false);
          onDragEnd();
        }}
      >
        <td>
          <div className="flex items-center gap-1">
            {canEdit && (
              <span
                className="grid h-6 w-4 cursor-grab place-items-center text-muted hover:text-primary active:cursor-grabbing"
                title="Drag to reorder"
                aria-hidden
                onMouseDown={() => setHandleHeld(true)}
                onMouseUp={() => setHandleHeld(false)}
              >
                <GripVertical size={14} />
              </span>
            )}
            <span className="inline-grid h-6 w-6 place-items-center rounded-full border border-line bg-surface-subtle text-xs text-primary">{stage.stage_order}</span>
            {canEdit && (
              <span className="flex flex-col">
                <button type="button" className={arrow} aria-label={`Move ${stage.nameEn} up`} title="Move up" disabled={isFirst} onClick={() => onMove('up')}><ChevronUp size={14} aria-hidden /></button>
                <button type="button" className={arrow} aria-label={`Move ${stage.nameEn} down`} title="Move down" disabled={isLast} onClick={() => onMove('down')}><ChevronDown size={14} aria-hidden /></button>
              </span>
            )}
          </div>
        </td>
        <td><span className="flex min-w-36 items-center gap-1.5 font-semibold">{stage.nameEn}{stage.is_main && <span className="inline-flex rounded-full border border-blue-border bg-blue-light px-1.5 py-0.5 text-[10px] leading-none font-bold text-blue" title="Main stage: finished in order, floor by floor">MAIN</span>}{stage.is_site && <span className="inline-flex rounded-full border border-line bg-surface-subtle px-1.5 py-0.5 text-[10px] leading-none font-bold text-muted" title="Site stage: work for the whole site, no floors">SITE</span>}</span><small className="mt-1 block text-xs text-muted [direction:rtl] text-left">{stage.nameAr}</small></td>
        <td className="min-w-30"><span className="my-1 block whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(stage.start_date)}</span><span className="my-1 block whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(stage.end_date)}</span></td>
        <td className="text-right">{formatCurrency(stage.spent)}</td>
        <td className="min-w-36">
          {stage.is_site ? (
            // A site stage has one checkbox for the whole site.
            <label className={`flex items-center gap-1.5 font-semibold ${canRecordWork ? 'cursor-pointer' : 'cursor-default'} [&_input]:accent-blue`}>
              <input type="checkbox" disabled={!canRecordWork} checked={stage.progress === 100} onChange={(event) => onFloorChange(stage.floors[0], event.target.checked)} />
              {stage.progress === 100 ? 'Finished' : 'Not finished'}
            </label>
          ) : (
            <>
              <div className="mb-2 whitespace-nowrap font-mono text-xs tabular-nums">{stage.doneFloors} of {stage.totalFloors} floors · {stage.progress}%</div>
              <div className="h-1.5 w-full overflow-hidden rounded-full border border-track-border bg-track"><div className="h-full min-w-0 rounded-full bg-blue transition-[width] duration-200" style={{ width: `${stage.progress}%` }} /></div>
              <Button size="sm" className="mt-2" onClick={onToggle}>{isExpanded ? 'Hide floors' : 'Show floors'}</Button>
            </>
          )}
        </td>
        <td className="text-right font-mono text-xs tabular-nums">{stage.planned}%</td>
        <td><span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-semibold ${statusStyles[stage.status]}`}>{statusLabel(stage)}</span></td>
        <td className="flex gap-1.5 whitespace-nowrap max-sm:gap-1">{canRecordWork && <Button size="sm" className="max-sm:px-2" onClick={onAddCost}>Add cost</Button>}{canEdit && <><Button size="sm" className="max-sm:px-2" onClick={onEdit}>Edit</Button><Button size="sm" variant="danger" className="max-sm:px-2" aria-label={`Delete ${stage.nameEn}`} title="Delete stage" disabled={deletePending} onClick={onDelete}><Trash2 size={14} aria-hidden /></Button></>}</td>
      </tr>
      {isExpanded && !stage.is_site && (
        <tr ref={(row) => keepRow(`${stage.id}:floors`, row)} className="bg-surface-subtle">
          <td className="!p-0" colSpan={8}>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-13 py-3 text-xs text-muted max-sm:pl-3.5 [&_strong]:text-primary [&_input]:accent-blue">
              <strong>{stage.nameEn} · {buildingName} ({doneHere} of {floors.length})</strong>
              {floors.length === 0 && <span>No floors recorded for this building.</span>}
              {floors.map((floor) => {
                const locked = canRecordWork && !!floor.lockedReason;
                const lockId = `lock-${stage.id}-${floor.buildingId}-${floor.floor}`;
                return (
                  <label
                    className={`flex items-center gap-1.5 ${locked ? 'cursor-not-allowed opacity-55' : canRecordWork ? 'cursor-pointer' : 'cursor-default'}`}
                    key={`${floor.buildingId}:${floor.floor}`}
                    title={locked ? floor.lockedReason ?? undefined : undefined}
                  >
                    <input type="checkbox" disabled={!canRecordWork || bulkPending || locked} checked={floor.isDone} onChange={(event) => onFloorChange(floor, event.target.checked)} aria-describedby={locked ? lockId : undefined} />
                    <span>{floorLabel(floor.floor)}</span>
                    {locked && <><Lock size={11} aria-hidden /><span id={lockId} className="sr-only">{floor.lockedReason}</span></>}
                  </label>
                );
              })}
              {canRecordWork && floors.some((f) => f.lockedReason) && (
                <span className="flex w-full items-center gap-1.5 text-[11px]"><Lock size={11} aria-hidden />{stage.is_main ? 'Main stages are finished in order: each floor after the one below it, and each main stage after the one before it.' : 'Locked floors are waiting for the main stages on that floor. Hover a floor to see what it needs.'}</span>
              )}
              {canRecordWork && floors.length > 0 && (
                <span className="ml-auto flex gap-1.5">
                  <Button size="sm" disabled={bulkPending || doneHere === floors.length} onClick={() => onSetAll(true)}>Mark all finished</Button>
                  <Button size="sm" disabled={bulkPending || doneHere === 0} onClick={() => onSetAll(false)}>Clear</Button>
                </span>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

const dialogField = 'flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted';

function AddCostDialog({ stage, isPending, onClose, onSave }: { stage: Stage; isPending: boolean; onClose: () => void; onSave: (amount: number, note: string) => Promise<void> }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) { setError('Enter a cost greater than zero.'); return; }
    try {
      await onSave(value, note.trim());
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }
  return (
    <Modal title={`Add cost · ${stage.nameEn}`} onClose={onClose} onSubmit={submit} submitLabel={isPending ? 'Saving…' : 'Add cost'} submitDisabled={isPending}>
      <div className="flex flex-col gap-3.5">
        <label className={dialogField}><span>Amount ($)</span><input autoFocus required type="number" min="0.01" step="any" value={amount} onChange={(event) => { setAmount(event.target.value); setError(''); }} placeholder="0.00" /></label>
        <label className={dialogField}><span>Note (optional)</span><input maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} placeholder="e.g. Rebar delivery, invoice #123" /></label>
      </div>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}

const optionBox = 'col-span-2 flex cursor-pointer items-start gap-2.5 rounded-md border border-line bg-surface-subtle p-3 text-xs text-muted max-sm:col-span-1 [&_input]:mt-0.5 [&_input]:accent-blue';

// The fields of the Add stage / Edit stage form.
interface StageForm {
  nameEn: string;
  nameAr: string;
  isMain: boolean;
  isSite: boolean;
  startDate: string;
  endDate: string;
}

// One dialog used for both "Add stage" and "Edit stage".
function StageDialog({ title, submitLabel, initial, canChangeSite = false, note, isPending, onClose, onSave }: {
  title: string;
  submitLabel: string;
  initial: StageForm;
  /** Site stage or floor stage can only be chosen when adding a stage. */
  canChangeSite?: boolean;
  note?: string;
  isPending: boolean;
  onClose: () => void;
  onSave: (form: StageForm) => Promise<void>;
}) {
  const [form, setForm] = useState<StageForm>(initial);
  const [error, setError] = useState('');

  // Update one field of the form.
  function setField(field: keyof StageForm, value: string | boolean) {
    setForm({ ...form, [field]: value });
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.nameEn.trim().length < 2) {
      setError('Stage name must be at least 2 characters.');
      return;
    }
    if (form.endDate < form.startDate) {
      setError('Planned finish cannot be before the start date.');
      return;
    }
    try {
      await onSave({ ...form, nameEn: form.nameEn.trim(), nameAr: form.nameAr.trim() });
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <Modal title={title} onClose={onClose} onSubmit={submit} submitLabel={isPending ? 'Saving…' : submitLabel} submitDisabled={isPending}>
      {note && <p className="mt-0 mb-3.5 text-xs text-muted">{note}</p>}
      <div className="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        <label className={dialogField}>
          <span>Stage name</span>
          <input autoFocus required minLength={2} maxLength={100} value={form.nameEn} onChange={(e) => setField('nameEn', e.target.value)} placeholder="e.g. HVAC, Elevators" />
        </label>
        <label className={dialogField}>
          <span>Arabic name (optional)</span>
          <input dir="rtl" maxLength={100} value={form.nameAr} onChange={(e) => setField('nameAr', e.target.value)} placeholder="مثال: التكييف" />
        </label>
        <label className={dialogField}>
          <span>Start date</span>
          <input type="date" required value={form.startDate} onChange={(e) => setField('startDate', e.target.value)} />
        </label>
        <label className={dialogField}>
          <span>Planned finish</span>
          <input type="date" required value={form.endDate} onChange={(e) => setField('endDate', e.target.value)} />
        </label>
        {canChangeSite && (
          <label className={optionBox}>
            <input type="checkbox" checked={form.isSite} onChange={(e) => setForm({ ...form, isSite: e.target.checked, isMain: false })} />
            <span>
              <strong className="block text-sm text-primary">Site stage (no floors)</strong>
              Work for the whole site, like roads, fences or landscaping. It has one “finished” checkbox instead of floors.
            </span>
          </label>
        )}
        {!form.isSite && (
          <label className={optionBox}>
            <input type="checkbox" checked={form.isMain} onChange={(e) => setField('isMain', e.target.checked)} />
            <span>
              <strong className="block text-sm text-primary">Main stage (structure)</strong>
              Main stages are finished in order, floor by floor. Other stages can only be ticked on floors whose main stages are finished.
            </span>
          </label>
        )}
      </div>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
