import { formatCurrency, projectBudgetMetrics, projectStages, stagePlannedProgress, stageProgress } from '../../domain/calculations';
import type { ApplicationSnapshot } from '../../types/application';
import type { Project } from '../../types/project';
import { Panel } from '../../components/ui/Panel';

export function ReportTables({ project, snapshot }: { project: Project; snapshot: ApplicationSnapshot }) {
  const metrics = projectBudgetMetrics(project, snapshot);
  const rows = [
    ['Estimated cost (BAC)', metrics.bac, 'Total of the cost estimation'],
    ['Project budget', metrics.budget, 'Estimate + 10% contingency'],
    ['Planned value (PV)', metrics.plannedValue, 'Value of work scheduled by today'],
    ['Earned value (EV)', metrics.earnedValue, 'Value of work actually done'],
    ['Actual cost (AC)', metrics.actualCost, 'Money spent so far'],
    ['Cost variance (EV − AC)', metrics.earnedValue - metrics.actualCost, 'Spending less than planned'],
    ['Schedule variance (EV − PV)', metrics.earnedValue - metrics.plannedValue, 'Ahead of schedule'],
    ['Estimate at completion (EAC)', metrics.forecastCost, 'BAC ÷ CPI'],
  ] as const;
  const stages = projectStages(project.id, snapshot.stages);

  return (
    <div className="grid grid-cols-[1fr_1.08fr] gap-4 max-[980px]:grid-cols-1 max-sm:gap-3.5">
      <Panel title="Earned value summary">
        <div className="w-full overflow-x-auto max-sm:-mr-px">
          <table className="min-w-[420px] w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_td]:px-2 [&_td]:py-2.5 [&_th]:text-left [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-right [&_.meaning]:text-muted max-sm:min-w-[430px]">
            <thead><tr><th>MEASURE</th><th className="text-right">VALUE</th><th>MEANING</th></tr></thead>
            <tbody>{rows.map(([label, value, meaning]) => <tr key={label}><td>{label}</td><td className="text-right">{formatCurrency(value)}</td><td className="text-muted">{meaning}</td></tr>)}</tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Stage report">
        <div className="w-full overflow-x-auto max-sm:-mr-px">
          <table className="min-w-[480px] w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2 [&_td]:px-2 [&_td]:py-2 [&_th]:text-left [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-right [&_.arabic-name]:mt-1 [&_.arabic-name]:block [&_.arabic-name]:text-xs [&_.arabic-name]:text-muted [&_.arabic-name]:[direction:rtl] [&_.arabic-name]:text-left">
            <thead><tr><th>STAGE</th><th className="text-right">SPENT</th><th className="text-right">PROGRESS</th><th className="text-right">PLANNED</th></tr></thead>
            <tbody>{stages.map((stage) => <tr key={stage.id}><td><span>{stage.name}</span><small className="mt-1 block text-xs text-muted [direction:rtl] text-left">{stage.nameAr}</small></td><td className="text-right">{formatCurrency(stage.spent)}</td><td className="text-right">{stageProgress(stage, project.floorCount)}%</td><td className="text-right">{stagePlannedProgress(stage)}%</td></tr>)}</tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
