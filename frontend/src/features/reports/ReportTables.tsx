import { formatCurrency } from '../../utils/format';
import type { Forecast, Project } from '../../types/project';
import type { Stage } from '../../types/stage';
import { Panel } from '../../components/ui/Panel';

export function ReportTables({ project, forecast, stages }: { project: Project; forecast?: Forecast; stages: Stage[] }) {
  const costVariance = forecast ? forecast.earnedValue - forecast.actualCost : 0;
  const scheduleVariance = forecast ? forecast.earnedValue - forecast.plannedValue : 0;
  const rows = forecast
    ? ([
        ['Estimated cost (BAC)', forecast.estimatedCost, 'Total of the cost estimation'],
        ['Project budget', forecast.budget, `Estimate + ${project.contingency}% contingency`],
        ['Planned value (PV)', forecast.plannedValue, 'Value of work scheduled by today'],
        ['Earned value (EV)', forecast.earnedValue, 'Value of work actually done'],
        ['Actual cost (AC)', forecast.actualCost, 'Money spent so far'],
        ['Cost variance (EV − AC)', costVariance, costVariance >= 0 ? 'Spending less than planned' : 'Spending more than planned'],
        ['Schedule variance (EV − PV)', scheduleVariance, scheduleVariance >= 0 ? 'Ahead of schedule' : 'Behind schedule'],
        ['Estimate at completion (EAC)', forecast.forecastCost, 'BAC ÷ CPI'],
      ] as const)
    : [];

  return (
    <div className="grid grid-cols-[1fr_1.08fr] gap-4 max-[980px]:grid-cols-1 max-sm:gap-3.5">
      <Panel title="Earned value summary">
        <div className="w-full overflow-x-auto max-sm:-mr-px">
          <table className="min-w-[420px] w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_td]:px-2 [&_td]:py-2.5 [&_th]:text-left [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-right [&_.meaning]:text-muted max-sm:min-w-[430px]">
            <thead><tr><th>MEASURE</th><th className="text-right">VALUE</th><th>MEANING</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={3} className="text-muted">Forecast is not available yet.</td></tr>}
              {rows.map(([label, value, meaning]) => <tr key={label}><td>{label}</td><td className="text-right">{formatCurrency(value)}</td><td className="text-muted">{meaning}</td></tr>)}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Stage report">
        <div className="w-full overflow-x-auto max-sm:-mr-px">
          <table className="min-w-[480px] w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2 [&_td]:px-2 [&_td]:py-2 [&_th]:text-left [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-right [&_.arabic-name]:mt-1 [&_.arabic-name]:block [&_.arabic-name]:text-xs [&_.arabic-name]:text-muted [&_.arabic-name]:[direction:rtl] [&_.arabic-name]:text-left">
            <thead><tr><th>STAGE</th><th className="text-right">SPENT</th><th className="text-right">PROGRESS</th><th className="text-right">PLANNED</th></tr></thead>
            <tbody>{stages.map((stage) => <tr key={stage.id}><td><span>{stage.fullName}</span><small className="mt-1 block text-xs text-muted [direction:rtl] text-left">{stage.nameAr}</small></td><td className="text-right">{formatCurrency(stage.spent)}</td><td className="text-right">{stage.progress}%</td><td className="text-right">{stage.planned}%</td></tr>)}</tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
