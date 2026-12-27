import { Rich } from '../../i18n/rich';
import { language, plural, t, tServer } from '../../i18n';
import { stageName } from '../../utils/stages';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, GripVertical, Lock, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { getErrorMessage } from '../../api/client';
import { useAddCost, useCreateStage, useDeleteStage, useReorderStages, useSetAllFloors, useSetFloor, useUpdateStage } from '../../hooks/useStages';
import { useSlideOnReorder } from '../../hooks/useSlideOnReorder';
import { useAuthStore } from '../../store/authStore';
import { CostsDialog } from './CostsDialog';
import { formatCurrency, formatDate } from '../../utils/format';
import { floorLabel } from '../../utils/floors';
import type { Building, Stage, StageFloor, StageStatus } from '../../types/stage';

interface StageTableProps {
  projectId: string;
  stages: Stage[];
  /** The building these stages belong to, or null for the site stages (roads, fences, ...). */
  building: Building | null;
  /** Manage stages: add, edit, delete, reorder. */
  canEdit: boolean;
  /** Record work: tick floors, add costs (also employees). */
  /** Default dates offered when adding a stage. */
  projectStart: string;
  projectEnd: string;
  /** A stage clicked in the Schedule: scroll to it and highlight it. */
  selectedStage?: { stageId: string; clickedAt: number } | null;
}

export function StageTable({ projectId, stages, building, canEdit, projectStart, projectEnd, selectedStage }: StageTableProps) {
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
  const [costsOf, setCostsOf] = useState<Stage | null>(null);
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

  // Tick / untick one floor (or the one checkbox of a site stage).
  function changeFloor(stage: Stage, floor: StageFloor, isDone: boolean) {
    setError('');
    setNotice('');
    setFloor.mutate({ stageId: stage.id, floorNumber: floor.floor, isDone }, { onError });
  }

  // "Mark all finished" (isDone = true) or "Clear" (isDone = false).
  // The server skips floors the rules don't allow; tell the user how many.
  function markAll(stage: Stage, isDone: boolean) {
    setError('');
    setNotice('');
    setAllFloors.mutate({ stageId: stage.id, isDone }, {
      onError,
      onSuccess: (result) => {
        if (result.skipped === 0) return;
        const reason = isDone
          ? t('the main stages on them are not finished yet')
          : t('later work on them is still ticked');
        setNotice(t('{0}: {1} floor(s) skipped because {2}.', stageName(stage), result.skipped, reason));
      },
    });
  }

  return (
    <>
      {(error || notice || canEdit) && (
        <div className="mb-3 flex items-center gap-3">
          {error && <p className="m-0 text-xs text-danger" role="alert">{error}</p>}
          {!error && notice && <p className="m-0 text-xs text-muted" role="status">{notice}</p>}
          {canEdit && <Button size="sm" variant="primary" className="ms-auto" icon={<Plus size={14} aria-hidden />} onClick={() => setAddOpen(true)}>{t('Add stage')}</Button>}
        </div>
      )}
      <div className="w-full overflow-x-auto">
        <table className="min-w-[940px] w-full border-collapse max-md:block max-md:min-w-0 max-md:[&_td]:block max-md:[&_td]:border-0 max-md:[&_td]:p-0 max-md:[&_tbody]:block max-md:[&_thead]:hidden text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_td]:px-2 [&_td]:py-2.5 [&_th]:text-start [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-end [&_.arabic-name]:mt-1 [&_.arabic-name]:block [&_.arabic-name]:text-xs [&_.arabic-name]:text-muted [&_.arabic-name]:[direction:rtl] [&_.arabic-name]:text-start">
          <thead><tr><th>#</th><th>{t('STAGE')}</th><th>{t('DATES')}</th><th>{t('SPENT')}</th><th title={t('How much the stage counts in the progress')}>{t('WEIGHT')}</th><th>{t('PROGRESS')}</th><th>{t('PLANNED')}</th><th>{t('STATUS')}</th><th /></tr></thead>
          <tbody>
            {stages.length === 0 && <tr><td colSpan={9} className="text-center text-muted">{building ? t('This building has no stages yet.') : t('No site stages yet. Add work for the whole site, like roads, fences or landscaping.')}</td></tr>}
            {stages.map((stage, index) => {
              const isExpanded = expandedId === stage.id;
              return (
                <StageRow
                  key={stage.id}
                  stage={stage}
                  canEdit={canEdit}
                  isExpanded={isExpanded}
                  bulkPending={setAllFloors.isPending && setAllFloors.variables?.stageId === stage.id}
                  onToggle={() => setExpandedId(isExpanded ? null : stage.id)}
                  onFloorChange={(floor, isDone) => changeFloor(stage, floor, isDone)}
                  onSetAll={(isDone) => markAll(stage, isDone)}
                  onAddCost={() => setCostStage(stage)}
                  onShowCosts={() => setCostsOf(stage)}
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
      {costsOf && <CostsDialog projectId={projectId} stage={costsOf} canEdit={canEdit} onClose={() => setCostsOf(null)} onAdd={() => { setCostStage(costsOf); setCostsOf(null); }} />}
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
          title={t('Edit stage · {0}', stageName(editStage))}
          submitLabel={t('Save changes')}
          initial={{
            nameEn: editStage.nameEn,
            nameAr: editStage.nameAr,
            isMain: editStage.is_main,
            weight: String(editStage.weight),
            startDate: editStage.start_date,
            endDate: editStage.end_date,
          }}
          isSite={editStage.is_site}
          isPending={updateStage.isPending}
          onClose={() => setEditStage(null)}
          onSave={async (form) => {
            await updateStage.mutateAsync({ stageId: editStage.id, data: { ...form, weight: Number(form.weight) } });
            setEditStage(null);
          }}
        />
      )}
      {deletingStage && deletingStage.spent > 0 && (
        <Modal title={t('Delete stage')} onClose={() => setDeletingStage(null)}>
          <p className="m-0 text-sm"><Rich text="{0} has {1} of recorded costs, so it can’t be deleted: the money would be missing in the project. If the costs are wrong, delete them first." values={[<strong>{stageName(deletingStage)}</strong>, formatCurrency(deletingStage.spent)]} /></p>
          <div className="mt-4 flex justify-end"><Button variant="primary" onClick={() => { setCostsOf(deletingStage); setDeletingStage(null); }}>{t('Show the costs')}</Button></div>
        </Modal>
      )}
      {deletingStage && deletingStage.spent === 0 && (
        <ConfirmDialog
          title={t('Delete stage')}
          isPending={deleteStage.isPending}
          onClose={() => setDeletingStage(null)}
          onConfirm={async () => {
            await deleteStage.mutateAsync(deletingStage.id);
            setDeletingStage(null);
          }}
        >
          <p><Rich text="Delete the stage {0}?" values={[<strong>{stageName(deletingStage)}</strong>]} /></p>
          {deletingStage.doneFloors > 0 && (
            <p className="rounded-md border border-danger-border bg-danger-light px-3 py-2 text-xs text-danger">
              {t('This also deletes: {0}.', plural(deletingStage.doneFloors, '1 finished floor', '{0} finished floors'))}
            </p>
          )}
          <p className="text-xs text-muted">{t('Reports linked to this stage are kept and marked “General”. This cannot be undone.')}</p>
        </ConfirmDialog>
      )}
      {addOpen && (
        <StageDialog
          title={building ? t('Add stage · {0}', building.name) : t('Add site stage')}
          submitLabel={t('Add stage')}
          note={building
            ? t('The stage is added to {0} only, at the end of its list, with every floor unfinished. You can move it up afterwards.', building.name)
            : t('A site stage is work for the whole site, like roads, fences or landscaping. It has one “finished” checkbox instead of floors.')}
          initial={{ nameEn: '', nameAr: '', isMain: false, weight: '5', startDate: projectStart, endDate: projectEnd }}
          isSite={!building}
          isPending={createStage.isPending}
          onClose={() => setAddOpen(false)}
          onSave={async (form) => {
            await createStage.mutateAsync({ ...form, weight: Number(form.weight), buildingId: building?.id });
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
    case 'COMPLETE': return t('Complete');
    case 'BEHIND': return t('Behind');
    case 'ON_TRACK': return stage.progress > 0 ? t('In progress') : t('On track');
    default: return t('Not started');
  }
}

function StageRow({ stage, canEdit, isExpanded, bulkPending, onToggle, onFloorChange, onSetAll, onAddCost, onShowCosts, onEdit, onDelete, deletePending, isFirst, isLast, onMove, isHighlighted, keepRow, isDragging, dropLine, onDragStart, onDragOver, onDrop, onDragEnd }: {
  stage: Stage;
  canEdit: boolean;
  isExpanded: boolean;
  bulkPending: boolean;
  onToggle: () => void;
  onFloorChange: (floor: StageFloor, isDone: boolean) => void;
  onSetAll: (isDone: boolean) => void;
  onAddCost: () => void;
  onShowCosts: () => void;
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

  // On a phone every stage is a card: the row becomes a grid of two columns.
  const card = 'max-md:mb-3 max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-3 max-md:rounded-md max-md:border max-md:border-line max-md:p-3';
  let rowClass = 'transition-colors duration-700';
  if (isHighlighted) rowClass += ' bg-blue-light';
  if (isDragging) rowClass = 'opacity-40';
  if (dropLine === 'above') rowClass = 'shadow-[inset_0_2px_0_var(--color-blue)]';
  if (dropLine === 'below') rowClass = 'shadow-[inset_0_-2px_0_var(--color-blue)]';

  const floors = stage.floors;
  const doneHere = stage.doneFloors;
  const arrow = 'grid h-5 w-5 max-md:h-10 max-md:w-10 cursor-pointer place-items-center rounded border-0 bg-transparent p-0 text-muted hover:bg-surface-subtle hover:text-primary disabled:cursor-not-allowed disabled:opacity-30';
  return (
    <>
      <tr
        ref={(row) => keepRow(stage.id, row)}
        className={`${card} ${rowClass}`}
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
        <td className="max-md:order-2 max-md:justify-self-end">
          <div className="flex items-center gap-1">
            {canEdit && (
              <span
                className="grid h-6 w-4 cursor-grab max-md:hidden place-items-center text-muted hover:text-primary active:cursor-grabbing"
                title={t('Drag to reorder')}
                aria-hidden
                onMouseDown={() => setHandleHeld(true)}
                onMouseUp={() => setHandleHeld(false)}
              >
                <GripVertical size={14} />
              </span>
            )}
            <span className="inline-grid h-6 w-6 place-items-center rounded-full max-md:hidden border border-line bg-surface-subtle text-xs text-primary">{stage.stage_order}</span>
            {canEdit && (
              <span className="flex flex-col max-md:flex-row">
                <button type="button" className={arrow} aria-label={t('Move {0} up', stageName(stage))} title={t('Move up')} disabled={isFirst} onClick={() => onMove('up')}><ChevronUp size={14} aria-hidden /></button>
                <button type="button" className={arrow} aria-label={t('Move {0} down', stageName(stage))} title={t('Move down')} disabled={isLast} onClick={() => onMove('down')}><ChevronDown size={14} aria-hidden /></button>
              </span>
            )}
          </div>
        </td>
        <td className="max-md:order-1 max-md:self-center"><span className="flex min-w-36 items-center gap-1.5 font-semibold max-md:min-w-0 max-md:flex-wrap max-md:text-sm">{stageName(stage)}{stage.is_main && <span className="inline-flex rounded-full border border-blue-border bg-blue-light px-1.5 py-0.5 text-[10px] leading-none font-bold text-blue" title={t('Main stage: finished in order, floor by floor')}>{t('MAIN')}</span>}{stage.is_site && <span className="inline-flex rounded-full border border-line bg-surface-subtle px-1.5 py-0.5 text-[10px] leading-none font-bold text-muted" title={t('Site stage: work for the whole site, no floors')}>{t('SITE')}</span>}</span>{language === 'en' && <small className="mt-1 block text-start text-xs text-muted [direction:rtl]">{stage.nameAr}</small>}</td>
        <td className="min-w-30 max-md:order-4 max-md:min-w-0"><CardLabel>{t('Dates')}</CardLabel><span className="my-1 block whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(stage.start_date)}</span><span className="my-1 block whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(stage.end_date)}</span></td>
        <td className="max-md:order-5"><CardLabel>{t('Spent')}</CardLabel>{stage.spent > 0
          ? <button type="button" className="cursor-pointer border-0 bg-transparent p-0 text-blue underline underline-offset-2 hover:text-primary max-md:min-h-8" title={t('Show the costs')} aria-label={t('Show the costs of {0}', stageName(stage))} onClick={onShowCosts}>{formatCurrency(stage.spent)}</button>
          : formatCurrency(stage.spent)}</td>
        <td className="tabular-nums max-md:order-6"><CardLabel>{t('Weight')}</CardLabel>{stage.weight}</td>
        <td className="min-w-36 max-md:order-3 max-md:col-span-2">
          {stage.is_site ? (
            // A site stage has one checkbox for the whole site.
            <label className={`flex items-center gap-1.5 font-semibold ${canEdit ? 'cursor-pointer' : 'cursor-default'} [&_input]:accent-blue`}>
              <input type="checkbox" disabled={!canEdit} checked={stage.progress === 100} onChange={(event) => onFloorChange(stage.floors[0], event.target.checked)} />
              {stage.progress === 100 ? t('Finished') : t('Not finished')}
            </label>
          ) : (
            <>
              <div className="mb-2 whitespace-nowrap font-mono text-xs tabular-nums">{t('{0} of {1} floors', stage.doneFloors, stage.totalFloors)} · {stage.progress}%</div>
              <div className="h-1.5 w-full overflow-hidden rounded-full border border-track-border bg-track"><div className="h-full min-w-0 rounded-full bg-blue transition-[width] duration-200" style={{ width: `${stage.progress}%` }} /></div>
              <Button size="sm" className="mt-2 max-md:min-h-10 max-md:w-full" onClick={onToggle}>{isExpanded ? t('Hide floors') : t('Show floors')}</Button>
            </>
          )}
        </td>
        <td className="font-mono text-xs tabular-nums max-md:order-6"><CardLabel>{t('Planned')}</CardLabel>{stage.planned}%</td>
        <td className="max-md:order-7"><CardLabel>{t('Status')}</CardLabel><span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-semibold ${statusStyles[stage.status]}`}>{statusLabel(stage)}</span></td>
        <td className="md:[&>button]:m-0.5 max-md:gap-1.5 max-md:order-8 max-md:col-span-2 max-md:!flex max-md:[&>button]:min-h-10 max-md:[&>button]:flex-1">{canEdit && <><Button size="sm" onClick={onAddCost}>{t('Add cost')}</Button><Button size="sm" onClick={onEdit}>{t('Edit')}</Button><Button size="sm" variant="danger" aria-label={t('Delete {0}', stageName(stage))} title={t('Delete stage')} disabled={deletePending} onClick={onDelete}><Trash2 size={14} aria-hidden /></Button></>}</td>
      </tr>
      {isExpanded && !stage.is_site && (
        <tr ref={(row) => keepRow(`${stage.id}:floors`, row)} className="bg-surface-subtle max-md:-mt-3 max-md:mb-3 max-md:block max-md:rounded-b-md max-md:border max-md:border-t-0 max-md:border-line">
          <td className="!p-0" colSpan={9}>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-13 py-3 text-xs text-muted max-md:px-3 max-md:[&_label]:min-h-8 [&_strong]:text-primary [&_input]:accent-blue">
              <strong>{stageName(stage)} · {t('{0} of {1} floors', doneHere, floors.length)}</strong>
              {floors.length === 0 && <span>{t('No floors recorded for this building.')}</span>}
              {floors.map((floor) => {
                const locked = canEdit && !!floor.lockedReason;
                const lockId = `lock-${stage.id}-${floor.buildingId}-${floor.floor}`;
                return (
                  <label
                    className={`flex items-center gap-1.5 ${locked ? 'cursor-not-allowed opacity-55' : canEdit ? 'cursor-pointer' : 'cursor-default'}`}
                    key={`${floor.buildingId}:${floor.floor}`}
                    title={locked ? tServer(floor.lockedReason ?? '') : undefined}
                  >
                    <input type="checkbox" disabled={!canEdit || bulkPending || locked} checked={floor.isDone} onChange={(event) => onFloorChange(floor, event.target.checked)} aria-describedby={locked ? lockId : undefined} />
                    <span>{floorLabel(floor.floor)}</span>
                    {locked && <><Lock size={11} aria-hidden /><span id={lockId} className="sr-only">{tServer(floor.lockedReason ?? '')}</span></>}
                  </label>
                );
              })}
              {canEdit && floors.some((f) => f.lockedReason) && (
                <span className="flex w-full items-center gap-1.5 text-[11px]"><Lock size={11} aria-hidden />{stage.is_main ? t('Main stages are finished in order: each floor after the one below it, and each main stage after the one before it.') : t('Locked floors are waiting for the main stages on that floor. Hover a floor to see what it needs.')}</span>
              )}
              {canEdit && floors.length > 0 && (
                <span className="ms-auto flex gap-1.5">
                  <Button size="sm" disabled={bulkPending || doneHere === floors.length} onClick={() => onSetAll(true)}>{t('Mark all finished')}</Button>
                  <Button size="sm" disabled={bulkPending || doneHere === 0} onClick={() => onSetAll(false)}>{t('Clear')}</Button>
                </span>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

/** The name of a value: on a phone there is no table header above it. */
function CardLabel({ children }: { children: string }) {
  return <span className="mb-0.5 block text-xs font-normal text-muted md:hidden">{children}</span>;
}

const dialogField = 'flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted';

function AddCostDialog({ stage, isPending, onClose, onSave }: { stage: Stage; isPending: boolean; onClose: () => void; onSave: (amount: number, note: string) => Promise<void> }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) { setError(t('Enter a cost greater than zero.')); return; }
    try {
      await onSave(value, note.trim());
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }
  return (
    <Modal title={t('Add cost · {0}', stageName(stage))} onClose={onClose} onSubmit={submit} submitLabel={isPending ? t('Saving…') : t('Add cost')} submitDisabled={isPending}>
      <div className="flex flex-col gap-3.5">
        <label className={dialogField}><span>{t('Amount ({0})', useAuthStore.getState().user?.company_currency ?? 'USD')}</span><input autoFocus required type="number" min="0.01" step="any" value={amount} onChange={(event) => { setAmount(event.target.value); setError(''); }} placeholder="0.00" /></label>
        <label className={dialogField}><span>{t('Note (optional)')}</span><input maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} placeholder={t('e.g. Rebar delivery, invoice #123')} /></label>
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
  weight: string;
  startDate: string;
  endDate: string;
}

// One dialog used for both "Add stage" and "Edit stage".
function StageDialog({ title, submitLabel, initial, isSite, note, isPending, onClose, onSave }: {
  title: string;
  submitLabel: string;
  initial: StageForm;
  /** A site stage has no floors, so it can't be a main stage. */
  isSite: boolean;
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
      setError(t('Stage name must be at least 2 characters.'));
      return;
    }
    if (form.endDate < form.startDate) {
      setError(t('Planned finish cannot be before the start date.'));
      return;
    }
    try {
      await onSave({ ...form, nameEn: form.nameEn.trim(), nameAr: form.nameAr.trim() });
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <Modal title={title} onClose={onClose} onSubmit={submit} submitLabel={isPending ? t('Saving…') : submitLabel} submitDisabled={isPending}>
      {note && <p className="mt-0 mb-3.5 text-xs text-muted">{note}</p>}
      <div className="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        <label className={dialogField}>
          <span>{t('Stage name')}</span>
          <input autoFocus required minLength={2} maxLength={100} value={form.nameEn} onChange={(e) => setField('nameEn', e.target.value)} placeholder={t('e.g. HVAC, Elevators')} />
        </label>
        <label className={dialogField}>
          <span>{t('Arabic name (optional)')}</span>
          <input dir="rtl" maxLength={100} value={form.nameAr} onChange={(e) => setField('nameAr', e.target.value)} placeholder="مثال: التكييف" />
        </label>
        <label className={dialogField}>
          <span>{t('Start date')}</span>
          <input type="date" required value={form.startDate} onChange={(e) => setField('startDate', e.target.value)} />
        </label>
        <label className={dialogField}>
          <span>{t('Planned finish')}</span>
          <input type="date" required value={form.endDate} onChange={(e) => setField('endDate', e.target.value)} />
        </label>
        <label className={`col-span-2 max-sm:col-span-1 ${dialogField}`}>
          <span>{t('Weight in the progress (0 to 100)')}</span>
          <input type="number" inputMode="decimal" required min={0} max={100} step="any" value={form.weight} onChange={(e) => setField('weight', e.target.value)} />
          <small className="font-normal">{isSite ? t('All standard stages of a building are 100 together. With 5, this counts like 5% of the buildings.') : t('A stage with 20 counts twice as much as one with 10. The standard stages are 100 together, by their usual share of the cost.')}</small>
        </label>
        {!isSite && (
          <label className={optionBox}>
            <input type="checkbox" checked={form.isMain} onChange={(e) => setField('isMain', e.target.checked)} />
            <span>
              <strong className="block text-sm text-primary">{t('Main stage (structure)')}</strong>{t('Main stages are finished in order, floor by floor. Other stages can only be ticked on floors whose main stages are finished.')}</span>
          </label>
        )}
      </div>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
