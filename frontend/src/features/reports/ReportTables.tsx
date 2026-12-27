import { t } from '../../i18n';
import { stageFullName } from '../../utils/stages';
import { formatCurrency } from '../../utils/format';
import type { Forecast, Project } from '../../types/project';
import type { Stage } from '../../types/stage';
import { Panel } from '../../components/ui/Panel';

export function ReportTables({ project, forecast, stages }: { project: Project; forecast?: Forecast; stages: Stage[] }) {
  const costVariance = forecast ? forecast.earnedValue - forecast.actualCost : 0;
  const scheduleVariance = forecast ? forecast.earnedValue - forecast.plannedValue : 0;
  const rows = forecast
    ? ([
        [t('Estimated cost (BAC)'), forecast.estimatedCost, t('Total of the cost estimation')],
        [t('Project budget'), forecast.budget, t('Estimate + {0}% contingency', project.contingency)],
        [t('Planned value (PV)'), forecast.plannedValue, t('Value of work scheduled by today')],
        [t('Earned value (EV)'), forecast.earnedValue, t('Value of work actually done')],
        [t('Actual cost (AC)'), forecast.actualCost, t('Money spent so far')],
        [t('Cost variance (EV − AC)'), costVariance, costVariance >= 0 ? t('Spending less than planned') : t('Spending more than planned')],
        [t('Schedule variance (EV − PV)'), scheduleVariance, scheduleVariance >= 0 ? t('Ahead of schedule') : t('Behind schedule')],
        [t('Estimate at completion (EAC)'), forecast.forecastCost, t('BAC ÷ CPI')],
      ] as const)
    : [];

  return (
    <div className="grid grid-cols-[1fr_1.08fr] gap-4 max-[980px]:grid-cols-1 max-sm:gap-3.5">
      <Panel title={t('Earned value summary')}>
        <div className="w-full overflow-x-auto max-sm:-mr-px">
          <table className="min-w-[420px] w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2.5 [&_td]:px-2 [&_td]:py-2.5 [&_th]:text-start [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-end [&_.meaning]:text-muted max-sm:min-w-[430px]">
            <thead><tr><th>{t('MEASURE')}</th><th className="text-end">{t('VALUE')}</th><th>{t('MEANING')}</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={3} className="text-muted">{t('Forecast is not available yet.')}</td></tr>}
              {rows.map(([label, value, meaning]) => <tr key={label}><td>{label}</td><td className="text-end">{formatCurrency(value)}</td><td className="text-muted">{meaning}</td></tr>)}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title={t('Stage report')}>
        <div className="w-full overflow-x-auto max-sm:-mr-px">
          <table className="min-w-[480px] w-full border-collapse text-xs text-primary [&_th]:border-b [&_td]:border-b [&_th]:border-line [&_td]:border-line [&_th]:px-2 [&_th]:py-2 [&_td]:px-2 [&_td]:py-2 [&_th]:text-start [&_th]:text-[10px] [&_th]:leading-tight [&_th]:font-bold [&_th]:tracking-[.09em] [&_th]:text-muted [&_.text-right]:text-end [&_.arabic-name]:mt-1 [&_.arabic-name]:block [&_.arabic-name]:text-xs [&_.arabic-name]:text-muted [&_.arabic-name]:[direction:rtl] [&_.arabic-name]:text-start">
            <thead><tr><th>{t('STAGE')}</th><th className="text-end">{t('SPENT')}</th><th className="text-end">{t('PROGRESS')}</th><th className="text-end">{t('PLANNED')}</th></tr></thead>
            <tbody>{stages.map((stage) => <tr key={stage.id}><td>{stageFullName(stage)}</td><td className="text-end">{formatCurrency(stage.spent)}</td><td className="text-end">{stage.progress}%</td><td className="text-end">{stage.planned}%</td></tr>)}</tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
