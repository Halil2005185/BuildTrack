import { Building2, Settings2, Trees } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { buildingProgress } from '../../utils/floors';
import type { Building, Stage } from '../../types/stage';

interface BuildingTabsProps {
  buildings: Building[];
  stages: Stage[];
  /** A building id, or 'site' for the site works. */
  selectedId: string;
  onSelect: (id: string) => void;
  /** Opens the Buildings page (add, edit, delete buildings). */
  onManage: () => void;
  canEdit: boolean;
}

const tabClass = (isSelected: boolean) =>
  `inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold ${isSelected ? 'border-blue bg-blue-light text-blue' : 'border-line bg-surface text-primary hover:bg-surface-subtle'}`;

// One tab per building, plus "Site works". Each building has its own stages, floors and schedule.
export function BuildingTabs({ buildings, stages, selectedId, onSelect, onManage, canEdit }: BuildingTabsProps) {
  const siteStages = stages.filter((s) => s.is_site);
  const siteDone = siteStages.filter((s) => s.progress === 100).length;

  return (
    <div className="flex flex-col gap-3">
      {buildings.length === 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-warning-light p-3 text-xs text-primary">
          <span>This site has no buildings yet. Add the buildings and their floors first; each building gets its own stages.</span>
          <Button size="sm" variant="primary" className="ml-auto" icon={<Building2 size={14} aria-hidden />} onClick={onManage}>{canEdit ? 'Add buildings' : 'Buildings'}</Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Buildings">
        {buildings.map((building) => (
          <button key={building.id} type="button" role="tab" aria-selected={building.id === selectedId} onClick={() => onSelect(building.id)} className={tabClass(building.id === selectedId)}>
            <Building2 size={14} aria-hidden />
            {building.name}
            <span className="font-mono font-normal tabular-nums opacity-80">{buildingProgress(building.id, stages)}%</span>
          </button>
        ))}
        <button type="button" role="tab" aria-selected={selectedId === 'site'} onClick={() => onSelect('site')} className={tabClass(selectedId === 'site')}>
          <Trees size={14} aria-hidden />
          Site works
          <span className="font-mono font-normal tabular-nums opacity-80">{siteDone}/{siteStages.length}</span>
        </button>
        {canEdit && buildings.length > 0 && (
          <Button size="sm" className="ml-auto" icon={<Settings2 size={14} aria-hidden />} onClick={onManage}>Manage buildings</Button>
        )}
      </div>
    </div>
  );
}

