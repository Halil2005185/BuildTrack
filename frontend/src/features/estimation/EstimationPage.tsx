import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { MetricCard } from '../../components/ui/MetricCard';
import { Panel } from '../../components/ui/Panel';
import { Icon } from '../../components/ui/Icon';
import { estimateContingency, estimateSubtotal, formatCurrency, lineTotal, projectBudget } from '../../domain/calculations';
import { useConstructionApp } from '../../hooks/useConstructionApp';
import type { EstimateItem } from '../../types/estimate';
import type { Project } from '../../types/project';
import { NoProjectState } from '../projects/NoProjectState';
import { PageIntro } from '../overview/OverviewPage';

interface EstimationPageProps {
  project?: Project;
  onCreateProject: () => void;
}

export function EstimationPage({ project, onCreateProject }: EstimationPageProps) {
  const { snapshot, service } = useConstructionApp();
  const estimate = snapshot.estimates.find((entry) => entry.projectId === project?.id);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('pcs');
  const [unitCost, setUnitCost] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const subtotal = estimateSubtotal(estimate);
  const contingency = estimateContingency(estimate);
  const budget = projectBudget(estimate);
  const lineTotalValue = useMemo(() => quantity * unitCost, [quantity, unitCost]);

  if (!project) {
    return <div className="flex flex-col gap-5 max-sm:gap-3.5"><PageIntro eyebrow="COST & QUANTITY ESTIMATION" title="Estimation" /><NoProjectState onCreate={onCreateProject} /></div>;
  }

  const activeProject = project;
  
  async function submitItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      if (editingId) {
        await service.updateEstimateItem(activeProject.id, editingId, { name: name.trim(), quantity, unit: unit.trim(), unitCost });
      } else {
        await service.addEstimateItem(activeProject.id, { name: name.trim(), quantity, unit: unit.trim(), unitCost });
      }
      resetForm();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save this item.');
    }
  }

  function editItem(item: EstimateItem) {
    setEditingId(item.id);
    setName(item.name);
    setQuantity(item.quantity);
    setUnit(item.unit);
    setUnitCost(item.unitCost);
    document.getElementById('estimate-item-name')?.focus();
  }

  function resetForm() {
    setEditingId(null);
    setName('');
    setQuantity(1);
    setUnit('pcs');
    setUnitCost(0);
    setError('');
  }

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro eyebrow="COST & QUANTITY ESTIMATION" title={activeProject.name} subtitle={`${activeProject.location || '—'} · ${activeProject.floorCount} floors · ${activeProject.client ? `Client: ${activeProject.client}` : 'No client set'}`} />
      <div className="grid grid-cols-4 gap-4 max-[980px]:grid-cols-2 max-sm:gap-2.5">
        <MetricCard label="ITEMS ADDED BY YOU" value={String(estimate?.items.length ?? 0)} helper="Added by you" />
        <MetricCard label="ESTIMATED COST" value={formatCurrency(subtotal)} helper="Sum of all items" />
        <article className="min-h-32 min-w-0 rounded-md border border-line bg-surface p-4 max-sm:min-h-28 max-sm:p-3">
          <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-muted">CONTINGENCY</div>
          <div className="flex items-center gap-2"><span className="mt-2 text-2xl leading-none font-bold tracking-[-.04em] text-primary max-sm:text-2xl">{formatCurrency(contingency)}</span><label className="flex items-center gap-1.5 text-muted"><span className="sr-only">Contingency rate percent</span><input className="h-7 w-16 rounded-md border border-line bg-surface px-1.5 py-0.5 text-right text-sm font-normal text-primary" type="number" min="0" max="100" value={estimate?.contingencyRate ?? 10} onChange={(event) => void service.updateContingencyRate(activeProject.id, Number(event.target.value))} /><span>%</span></label></div>
          <p className="mt-2.5 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-muted max-sm:text-xs max-sm:leading-snug">Rate</p>
        </article>
        <article className="min-h-32 min-w-0 rounded-md border border-primary bg-primary p-4 text-white max-sm:min-h-28 max-sm:p-3">
          <div className="text-[10px] leading-tight font-bold tracking-[.11em] text-white">PROJECT BUDGET</div>
          <div className="mt-2 text-2xl leading-none font-bold tracking-[-.04em] text-white max-sm:text-2xl">{formatCurrency(budget)}</div>
          <p className="mt-3 mb-0 flex min-h-4 items-center gap-1.5 text-xs text-slate-300 max-sm:text-xs max-sm:leading-snug">Estimated cost +{estimate?.contingencyRate ?? 10}% contingency</p>
        </article>
      </div>
      <Panel
        title={editingId ? 'Edit item' : 'Add an item'}
        description="Type the name and cost, then press Add or Enter. Keep adding until every item is listed."
        contentClassName=""
      >
        <form className="grid grid-cols-[minmax(180px,1fr)_145px_145px_180px_auto] items-end gap-2.5 max-[1250px]:grid-cols-[minmax(180px,1fr)_120px_120px_150px_auto] max-[980px]:grid-cols-2 max-sm:gap-2.5" onSubmit={submitItem}>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted max-[980px]:col-span-full max-sm:col-span-full">
            <span>Item name</span>
            <input className="focus-visible:outline-2 focus-visible:outline-brand" id="estimate-item-name" autoFocus required value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Ready-mix concrete C30" />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted">
            <span>Quantity</span>
            <input type="number" min="0" step="any" required value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted">
            <span>Unit</span>
            <input required value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="pcs" />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted [&_input]:h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-line [&_input]:bg-surface [&_input]:px-3 [&_input]:text-sm [&_input]:font-normal [&_input]:text-primary [&_input::placeholder]:text-muted max-sm:col-span-full">
            <span>Unit cost ($)</span>
            <input type="number" min="0" step="any" required value={unitCost} onChange={(event) => setUnitCost(Number(event.target.value))} />
          </label>
          <Button variant="primary" className="h-10 max-[980px]:justify-self-start max-sm:col-span-full max-sm:w-full" type="submit">{editingId ? 'Save' : 'Add'}</Button>
        </form>
        <div className="mt-2.5 flex min-h-6 items-center justify-between text-xs text-muted max-sm:flex-wrap max-sm:items-start max-sm:gap-x-3 max-sm:gap-y-1.5"><span>Line total: <strong className="text-primary">{formatCurrency(lineTotalValue)}</strong></span>{error && <span className="text-xs text-danger">{error}</span>}{editingId && <Button variant="quiet" size="sm" onClick={resetForm}>Cancel edit</Button>}</div>
      </Panel>
      <Panel title="Bill of quantities" action={<span className="text-xs text-muted">{estimate?.items.length ?? 0} {estimate?.items.length === 1 ? 'item' : 'items'}</span>}>
        {(estimate?.items.length ?? 0) > 0 ? (
          <div className="w-full overflow-x-auto max-sm:-mr-px">
            <table className="min-w-[730px] w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2 [&_td]:px-2 [&_td]:py-2 [&_th]:text-left [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-right [&_td]:py-2.5 [&_tfoot_th]:py-2.5 [&_tfoot_td]:py-2.5 [&_tfoot_th]:text-xs [&_tfoot_th]:tracking-normal [&_tfoot_td]:text-xs [&_tfoot_td]:tracking-normal [&_tfoot_tr:last-child]:font-bold [&_tfoot_tr:last-child]:text-brand [&_tfoot_tr:last-child_th]:text-brand [&_tfoot_tr:last-child_td]:text-brand">
              <thead><tr><th>#</th><th>ITEM</th><th className="text-right">QTY</th><th>UNIT</th><th className="text-right">UNIT COST</th><th className="text-right">TOTAL</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {estimate?.items.map((item, index) => (
                  <tr key={item.id}>
                    <td className="text-muted">{index + 1}</td><td>{item.name}</td><td className="text-right">{item.quantity}</td><td>{item.unit}</td><td className="text-right">{formatCurrency(item.unitCost)}</td><td className="text-right">{formatCurrency(lineTotal(item))}</td>
                    <td className="flex items-center justify-end gap-2.5 whitespace-nowrap"><Button size="sm" onClick={() => editItem(item)}>Edit</Button><button className="cursor-pointer border-0 bg-transparent px-0.5 py-1 text-xs text-muted hover:text-danger hover:underline" onClick={() => void service.deleteEstimateItem(activeProject.id, item.id)}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><th colSpan={5} className="text-left">Estimated cost</th><th className="text-right">{formatCurrency(subtotal)}</th><td /></tr>
                <tr><td colSpan={5}>Contingency {estimate?.contingencyRate ?? 10}%</td><td className="text-right">{formatCurrency(contingency)}</td><td /></tr>
                <tr className="font-bold text-brand"><th colSpan={5} className="text-left">Project budget</th><th className="text-right">{formatCurrency(budget)}</th><td /></tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="grid justify-items-center px-3 py-7 text-center text-muted"><div className="grid size-10 place-items-center rounded-full bg-surface-subtle text-muted"><Icon name="estimate" size={22} /></div><p className="mt-2.5 mb-1 font-bold text-primary">No cost items yet.</p><span className="text-xs">Add materials and quantities above to calculate the project budget.</span></div>
        )}
      </Panel>
    </div>
  );
}
