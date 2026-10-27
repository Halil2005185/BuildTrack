import { formatCurrency, projectBudget, projectStages } from '../../domain/calculations';
import type { ApplicationSnapshot } from '../../types/application';
import type { Project } from '../../types/project';
import { Panel } from '../../components/ui/Panel';

export function SpendingByStage({ project, snapshot }: { project: Project; snapshot: ApplicationSnapshot }) {
  const stages = projectStages(project.id, snapshot.stages);
  const totalSpent = stages.reduce((sum, stage) => sum + stage.spent, 0);
  const budget = projectBudget(snapshot.estimates.find((estimate) => estimate.projectId === project.id));
  const denominator = budget || 1;

  return (
    <Panel title="Spending by stage" action={<span className="text-xs text-muted">Total {formatCurrency(totalSpent)} of {formatCurrency(budget)} budget</span>}>
      <div className="flex flex-col gap-3">
        {stages.map((stage) => {
          const spentPercent = Math.round((stage.spent / denominator) * 100);
          return (
            <div key={stage.id}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-xs text-primary max-sm:items-start max-sm:flex-col max-sm:gap-1"><span className="min-w-0">{stage.name} <span className="text-xs text-muted [direction:rtl]">{stage.nameAr}</span></span><span className="shrink-0 font-mono text-xs tabular-nums">{formatCurrency(stage.spent)} <i className="px-1 text-muted not-italic">·</i> {spentPercent}%</span></div>
              <div className="h-1.5 w-full overflow-hidden rounded-full border border-track-border bg-track"><div className="h-full min-w-0 rounded-full bg-blue transition-[width] duration-200" style={{ width: `${Math.max(spentPercent, stage.spent > 0 ? 1 : 0)}%` }} /></div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
