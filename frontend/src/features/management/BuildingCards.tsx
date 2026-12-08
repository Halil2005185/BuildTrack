import { ArrowRight, Building2, Settings2, Trees } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { buildingProgress, floorRange } from '../../utils/floors';
import type { Building, Stage } from '../../types/stage';

interface BuildingCardsProps {
  buildings: Building[];
  stages: Stage[];
  /** Opens one building's management: a building id, or 'site' for the site works. */
  onOpen: (id: string) => void;
  /** Opens the Buildings page (add, rename, delete buildings). */
  onManage: () => void;
  canEdit: boolean;
}

const cardClass = 'flex cursor-pointer flex-col gap-2 rounded-md border border-line bg-surface p-4 text-left hover:border-blue hover:bg-surface-subtle';

// One card per building, plus "Site works". Each card opens that building's own management page.
export function BuildingCards({ buildings, stages, onOpen, onManage, canEdit }: BuildingCardsProps) {
  const siteStages = stages.filter((s) => s.is_site);
  const siteDone = siteStages.filter((s) => s.progress === 100).length;

  if (buildings.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-warning-light p-3 text-xs text-primary">
        <span>This site has no buildings yet. Add the buildings and their floors first; each building gets its own stages and management.</span>
        <Button size="sm" variant="primary" className="ml-auto" icon={<Building2 size={14} aria-hidden />} onClick={onManage}>{canEdit ? 'Add buildings' : 'Buildings'}</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-3 max-[980px]:grid-cols-2 max-sm:grid-cols-1">
        {buildings.map((building) => {
          const progress = buildingProgress(building.id, stages);
          const count = stages.filter((s) => s.building_id === building.id).length;
          return (
            <button key={building.id} type="button" className={cardClass} onClick={() => onOpen(building.id)}>
              <span className="flex items-center gap-2 text-sm font-bold text-primary">
                <Building2 size={16} aria-hidden />
                {building.name}
                <ArrowRight size={14} className="ml-auto text-muted" aria-hidden />
              </span>
              <span className="text-xs text-muted">{floorRange(building)} · {count} stages</span>
              <span className="font-mono text-xs tabular-nums text-primary">{progress}% done</span>
              <span className="h-1.5 w-full overflow-hidden rounded-full border border-track-border bg-track"><span className="block h-full rounded-full bg-blue" style={{ width: `${progress}%` }} /></span>
            </button>
          );
        })}
        <button type="button" className={cardClass} onClick={() => onOpen('site')}>
          <span className="flex items-center gap-2 text-sm font-bold text-primary">
            <Trees size={16} aria-hidden />
            Site works
            <ArrowRight size={14} className="ml-auto text-muted" aria-hidden />
          </span>
          <span className="text-xs text-muted">Roads, fences, landscaping…</span>
          <span className="font-mono text-xs tabular-nums text-primary">{siteDone} of {siteStages.length} finished</span>
        </button>
      </div>
      {canEdit && (
        <div><Button size="sm" icon={<Settings2 size={14} aria-hidden />} onClick={onManage}>Add or rename buildings</Button></div>
      )}
    </div>
  );
}
