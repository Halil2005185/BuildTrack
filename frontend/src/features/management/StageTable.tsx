import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatCurrency, formatDate, stagePlannedProgress, stageProgress } from '../../domain/calculations';
import { useConstructionApp } from '../../hooks/useConstructionApp';
import type { Project } from '../../types/project';
import type { Stage } from '../../types/stage';

interface StageTableProps {
  project: Project;
  stages: Stage[];
}

export function StageTable({ project, stages }: StageTableProps) {
  const { service } = useConstructionApp();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [costStage, setCostStage] = useState<Stage | null>(null);
  const [editStage, setEditStage] = useState<Stage | null>(null);

  return (
    <>
      <div className="w-full overflow-x-auto">
        <table className="min-w-[1020px] w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_td]:px-2 [&_td]:py-2.5 [&_th]:text-left [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-right [&_.arabic-name]:mt-1 [&_.arabic-name]:block [&_.arabic-name]:text-xs [&_.arabic-name]:text-muted [&_.arabic-name]:[direction:rtl] [&_.arabic-name]:text-left">
          <thead><tr><th>#</th><th>STAGE</th><th>DATES</th><th className="text-right">SPENT</th><th>PROGRESS</th><th className="text-right">PLANNED</th><th>STATUS</th><th /></tr></thead>
          <tbody>
            {stages.map((stage) => {
              const progress = stageProgress(stage, project.floorCount);
              const isExpanded = expandedId === stage.id;
              return (
                <StageRow
                  key={stage.id}
                  project={project}
                  stage={stage}
                  progress={progress}
                  planned={stagePlannedProgress(stage)}
                  isExpanded={isExpanded}
                  onToggle={() => setExpandedId(isExpanded ? null : stage.id)}
                  onFloorChange={(floorNumber, completed) => void service.setFloorCompletion(stage.id, floorNumber, completed)}
                  onAddCost={() => setCostStage(stage)}
                  onEdit={() => setEditStage(stage)}
                />
              );
            })}
          </tbody>
        </table>
      </div>
      {costStage && <AddCostDialog stage={costStage} onClose={() => setCostStage(null)} onSave={async (amount) => { await service.addStageCost(costStage.id, amount); setCostStage(null); }} />}
      {editStage && <EditStageDialog stage={editStage} onClose={() => setEditStage(null)} onSave={async (startDate, finishDate) => { await service.updateStage(editStage.id, { startDate, finishDate }); setEditStage(null); }} />}
    </>
  );
}

function StageRow({ project, stage, progress, planned, isExpanded, onToggle, onFloorChange, onAddCost, onEdit }: {
  project: Project;
  stage: Stage;
  progress: number;
  planned: number;
  isExpanded: boolean;
  onToggle: () => void;
  onFloorChange: (floorNumber: number, completed: boolean) => void;
  onAddCost: () => void;
  onEdit: () => void;
}) {
  const status = progress === 100 ? 'Complete' : progress > 0 ? 'In progress' : 'Not started';
  const statusClasses = status === 'Complete'
    ? 'border-success-border bg-success-light text-success'
    : status === 'In progress'
      ? 'border-blue-border bg-blue-light text-blue'
      : 'border-line bg-surface text-muted';
  return (
    <>
      <tr>
        <td><span className="inline-grid h-6 w-6 place-items-center rounded-full border border-line bg-surface-subtle text-xs text-primary">{stage.order}</span></td>
        <td><span className="block min-w-36 font-semibold">{stage.name}</span><small className="mt-1 block text-xs text-muted [direction:rtl] text-left">{stage.nameAr}</small></td>
        <td className="min-w-30"><span className="my-1 block whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(stage.startDate)}</span><span className="my-1 block whitespace-nowrap font-mono text-xs tabular-nums">{formatDate(stage.finishDate)}</span></td>
        <td className="text-right">{formatCurrency(stage.spent)}</td>
        <td className="min-w-36">
          <div className="mb-2 whitespace-nowrap font-mono text-xs tabular-nums">{stage.completedFloors.length} of {project.floorCount} floors · {progress}%</div>
          <div className="h-1.5 w-full overflow-hidden rounded-full border border-track-border bg-track"><div className="h-full min-w-0 rounded-full bg-blue transition-[width] duration-200" style={{ width: `${progress}%` }} /></div>
          <Button size="sm" className="mt-2" onClick={onToggle}>{isExpanded ? 'Hide floors' : 'Show floors'}</Button>
        </td>
        <td className="text-right font-mono text-xs tabular-nums">{planned}%</td>
        <td><span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-semibold ${statusClasses}`}>{status}</span></td>
        <td className="flex gap-1.5 whitespace-nowrap max-sm:gap-1"><Button size="sm" className="max-sm:px-2" onClick={onAddCost}>Add cost</Button><Button size="sm" className="max-sm:px-2" onClick={onEdit}>Edit</Button></td>
      </tr>
      {isExpanded && (
        <tr className="bg-surface-subtle">
          <td className="!p-0" colSpan={8}>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-13 py-3 text-xs text-muted max-sm:pl-3.5 [&_strong]:text-primary [&_input]:accent-blue">
              <strong>{stage.name} · floors</strong>
              {Array.from({ length: project.floorCount }, (_, index) => {
                const floor = index + 1;
                return (
                  <label className="flex cursor-pointer items-center gap-1.5" key={floor}>
                    <input type="checkbox" checked={stage.completedFloors.includes(floor)} onChange={(event) => onFloorChange(floor, event.target.checked)} />
                    <span>Floor {floor}</span>
                  </label>
                );
              })}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function AddCostDialog({ stage, onClose, onSave }: { stage: Stage; onClose: () => void; onSave: (amount: number) => Promise<void> }) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) { setError('Enter a cost greater than zero.'); return; }
    await onSave(value);
  }
  return (
    <Modal title={`Add cost · ${stage.name}`} onClose={onClose} onSubmit={submit} submitLabel="Add cost">
      <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted"><span>Amount ($)</span><input autoFocus required type="number" min="0.01" step="any" value={amount} onChange={(event) => { setAmount(event.target.value); setError(''); }} placeholder="0.00" /></label>
      {error && <p className="text-xs text-danger">{error}</p>}
    </Modal>
  );
}

function EditStageDialog({ stage, onClose, onSave }: { stage: Stage; onClose: () => void; onSave: (startDate: string, finishDate: string) => Promise<void> }) {
  const [startDate, setStartDate] = useState(stage.startDate);
  const [finishDate, setFinishDate] = useState(stage.finishDate);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSave(startDate, finishDate);
  }
  return (
    <Modal title={`Edit stage · ${stage.name}`} onClose={onClose} onSubmit={submit} submitLabel="Save changes">
      <div className="grid grid-cols-2 gap-3.5 max-sm:grid-cols-1">
        <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary"><span>Start date</span><input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
        <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary"><span>Planned finish</span><input type="date" required value={finishDate} onChange={(event) => setFinishDate(event.target.value)} /></label>
      </div>
    </Modal>
  );
}
