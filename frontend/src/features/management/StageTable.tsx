import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { getErrorMessage } from '../../api/client';
import { useAddCost, useSetAllFloors, useSetFloor, useUpdateStage } from '../../hooks/useStages';
import { formatCurrency, formatDate } from '../../utils/format';
import type { Stage, StageStatus } from '../../types/stage';

interface StageTableProps {
  projectId: string;
  stages: Stage[];
  canEdit: boolean;
}

export function StageTable({ projectId, stages, canEdit }: StageTableProps) {
  const setFloor = useSetFloor(projectId);
  const setAllFloors = useSetAllFloors(projectId);
  const addCost = useAddCost(projectId);
  const updateStage = useUpdateStage(projectId);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [costStage, setCostStage] = useState<Stage | null>(null);
  const [editStage, setEditStage] = useState<Stage | null>(null);
  const [error, setError] = useState('');
  const onError = (caught: unknown) => setError(getErrorMessage(caught));

  return (
    <>
      {error && <p className="mt-0 mb-3 text-xs text-danger" role="alert">{error}</p>}
      <div className="w-full overflow-x-auto">
        <table className="min-w-[1020px] w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_td]:px-2 [&_td]:py-2.5 [&_th]:text-left [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-right [&_.arabic-name]:mt-1 [&_.arabic-name]:block [&_.arabic-name]:text-xs [&_.arabic-name]:text-muted [&_.arabic-name]:[direction:rtl] [&_.arabic-name]:text-left">
          <thead><tr><th>#</th><th>STAGE</th><th>DATES</th><th className="text-right">SPENT</th><th>PROGRESS</th><th className="text-right">PLANNED</th><th>STATUS</th><th /></tr></thead>
          <tbody>
            {stages.length === 0 && <tr><td colSpan={8} className="text-center text-muted">This project has no stages yet.</td></tr>}
            {stages.map((stage) => {
              const isExpanded = expandedId === stage.id;
              return (
                <StageRow
                  key={stage.id}
                  stage={stage}
                  canEdit={canEdit}
                  isExpanded={isExpanded}
                  bulkPending={setAllFloors.isPending && setAllFloors.variables?.stageId === stage.id}
                  onToggle={() => setExpandedId(isExpanded ? null : stage.id)}
                  onFloorChange={(floorNumber, isDone) => { setError(''); setFloor.mutate({ stageId: stage.id, floorNumber, isDone }, { onError }); }}
                  onSetAll={(isDone) => { setError(''); setAllFloors.mutate({ stageId: stage.id, isDone }, { onError }); }}
                  onAddCost={() => setCostStage(stage)}
                  onEdit={() => setEditStage(stage)}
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
        <EditStageDialog
          stage={editStage}
          isPending={updateStage.isPending}
          onClose={() => setEditStage(null)}
          onSave={async (startDate, endDate) => {
            await updateStage.mutateAsync({ stageId: editStage.id, data: { startDate, endDate } });
            setEditStage(null);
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

function StageRow({ stage, canEdit, isExpanded, bulkPending, onToggle, onFloorChange, onSetAll, onAddCost, onEdit }: {
  stage: Stage;
  canEdit: boolean;
  isExpanded: boolean;
  bulkPending: boolean;
  onToggle: () => void;
  onFloorChange: (floorNumber: number, isDone: boolean) => void;
  onSetAll: (isDone: boolean) => void;
  onAddCost: () => void;
  onEdit: () => void;
}) {
  return (
    <>
      <tr>
        <td><span className="inline-grid h-6 w-6 place-items-center rounded-full border border-line bg-surface-subtle text-xs text-primary">{stage.stage_order}</span></td>
        <td><span className="block min-w-36 font-semibold">{stage.nameEn}</span><small className="mt-1 block text-xs text-muted [direction:rtl] text-left">{stage.nameAr}</small></td>
        <td className="min-w-30"><span className="my-1 block whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(stage.start_date)}</span><span className="my-1 block whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(stage.end_date)}</span></td>
        <td className="text-right">{formatCurrency(stage.spent)}</td>
        <td className="min-w-36">
          <div className="mb-2 whitespace-nowrap font-mono text-xs tabular-nums">{stage.doneFloors} of {stage.totalFloors} floors · {stage.progress}%</div>
          <div className="h-1.5 w-full overflow-hidden rounded-full border border-track-border bg-track"><div className="h-full min-w-0 rounded-full bg-blue transition-[width] duration-200" style={{ width: `${stage.progress}%` }} /></div>
          <Button size="sm" className="mt-2" onClick={onToggle}>{isExpanded ? 'Hide floors' : 'Show floors'}</Button>
        </td>
        <td className="text-right font-mono text-xs tabular-nums">{stage.planned}%</td>
        <td><span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-semibold ${statusStyles[stage.status]}`}>{statusLabel(stage)}</span></td>
        <td className="flex gap-1.5 whitespace-nowrap max-sm:gap-1">{canEdit && <><Button size="sm" className="max-sm:px-2" onClick={onAddCost}>Add cost</Button><Button size="sm" className="max-sm:px-2" onClick={onEdit}>Edit</Button></>}</td>
      </tr>
      {isExpanded && (
        <tr className="bg-surface-subtle">
          <td className="!p-0" colSpan={8}>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-13 py-3 text-xs text-muted max-sm:pl-3.5 [&_strong]:text-primary [&_input]:accent-blue">
              <strong>{stage.nameEn} · floors</strong>
              {stage.floors.length === 0 && <span>No floors recorded for this stage.</span>}
              {stage.floors.map((floor) => (
                <label className={`flex items-center gap-1.5 ${canEdit ? 'cursor-pointer' : 'cursor-default'}`} key={floor.floor}>
                  <input type="checkbox" disabled={!canEdit || bulkPending} checked={floor.isDone} onChange={(event) => onFloorChange(floor.floor, event.target.checked)} />
                  <span>Floor {floor.floor}</span>
                </label>
              ))}
              {canEdit && stage.floors.length > 0 && (
                <span className="ml-auto flex gap-1.5">
                  <Button size="sm" disabled={bulkPending || stage.doneFloors === stage.totalFloors} onClick={() => onSetAll(true)}>Mark all finished</Button>
                  <Button size="sm" disabled={bulkPending || stage.doneFloors === 0} onClick={() => onSetAll(false)}>Clear</Button>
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

function EditStageDialog({ stage, isPending, onClose, onSave }: { stage: Stage; isPending: boolean; onClose: () => void; onSave: (startDate: string, endDate: string) => Promise<void> }) {
  const [startDate, setStartDate] = useState(stage.start_date);
  const [endDate, setEndDate] = useState(stage.end_date);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (endDate < startDate) { setError('Planned finish cannot be before the start date.'); return; }
    try {
      await onSave(startDate, endDate);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }
  return (
    <Modal title={`Edit stage · ${stage.nameEn}`} onClose={onClose} onSubmit={submit} submitLabel={isPending ? 'Saving…' : 'Save changes'} submitDisabled={isPending}>
      <div className="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        <label className={dialogField}><span>Start date</span><input type="date" required value={startDate} onChange={(event) => { setStartDate(event.target.value); setError(''); }} /></label>
        <label className={dialogField}><span>Planned finish</span><input type="date" required value={endDate} onChange={(event) => { setEndDate(event.target.value); setError(''); }} /></label>
      </div>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </Modal>
  );
}
