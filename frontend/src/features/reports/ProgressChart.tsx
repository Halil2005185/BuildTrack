import type { Project } from '../../types/project';
import type { Stage } from '../../types/stage';

export function ProgressChart({ project, stages }: { project: Project; stages: Stage[] }) {
  const plannedPoints = '0,150 80,145 160,140 240,130 320,118 400,100 480,76 560,46 640,22 720,8';
  const orderedStages = [...stages].sort((a, b) => a.order - b.order);
  const totalWork = orderedStages.length * Math.max(project.floorCount, 0);
  const completedWorkByStage = orderedStages.map((stage) =>
    new Set(stage.completedFloors.filter(
      (floor) => floor >= 1 && floor <= project.floorCount,
    )).size,
  );
  const actualPoints = completedWorkByStage.map((_, index) => {
    const completedWork = completedWorkByStage
      .slice(0, index + 1)
      .reduce((total, work) => total + work, 0);
    const progress = totalWork > 0 ? (completedWork / totalWork) * 100 : 0;
    const x = 720 * ((index + 1) / orderedStages.length);
    const y = 160 - (progress * 1.42);
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-end gap-3.5 whitespace-nowrap text-xs text-muted max-sm:gap-2 max-sm:text-[10px]"><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-3 rounded-sm border border-blue bg-blue-light" />Planned</span><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-3 rounded-sm border border-brand bg-brand" />Actual</span><span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-0.5 border-0 border-l-2 border-solid border-l-[var(--color-danger-strong)] bg-transparent" />Today</span></div>
      <div className="overflow-x-auto">
        <svg className="block h-52 w-full min-w-[600px] overflow-visible max-sm:h-45" viewBox="0 0 760 190" role="img" aria-label="Planned versus actual project progress">
          {[0, 25, 50, 75, 100].map((value) => {
            const y = 160 - value * 1.42;
            return <g key={value}><line x1="55" x2="748" y1={y} y2={y} stroke="var(--color-line)" strokeWidth="1" /><text x="8" y={y + 4} fill="var(--color-muted)" fontFamily="Arial, sans-serif" fontSize="12">{value}%</text></g>;
          })}
          <line x1="90" x2="90" y1="18" y2="160" stroke="var(--color-danger-strong)" strokeWidth="1.5" />
          <polyline points={plannedPoints} transform="translate(28 0)" fill="none" stroke="var(--color-blue)" strokeWidth="2.5" />
          <polyline points={`0,160 ${actualPoints}`} transform="translate(28 0)" fill="none" stroke="var(--color-brand)" strokeWidth="2.5" />
        </svg>
      </div>
    </div>
  );
}

