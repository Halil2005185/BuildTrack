import { Building2, Settings2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { buildingProgress, floorRange } from '../../utils/floors';
import type { Building, Stage } from '../../types/stage';

interface BuildingTabsProps {
  buildings: Building[];
  stages: Stage[];
  selectedId: string;
  onSelect: (buildingId: string) => void;
  /** Opens the Buildings page (add, edit, delete buildings). */
  onManage: () => void;
  canEdit: boolean;
}

// The buildings of the site as tabs. The stage table below shows the floors of the selected building.
export function BuildingTabs({ buildings, stages, selectedId, onSelect, onManage, canEdit }: BuildingTabsProps) {
  // No buildings yet: the stages have no floors to tick.
  if (buildings.length === 0) {
    return (
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-line bg-warning-light p-3 text-xs text-primary">
        <span>This site has no buildings yet, so there are no floors to tick. Add the buildings and their floors first.</span>
        <Button size="sm" variant="primary" className="ml-auto" icon={<Building2 size={14} aria-hidden />} onClick={onManage}>{canEdit ? 'Add buildings' : 'Buildings'}</Button>
      </div>
    );
  }

  const selected = buildings.find((b) => b.id === selectedId);

  return (
    <div className="mb-4 rounded-md border border-line bg-surface-subtle p-3">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Buildings">
        {buildings.map((building) => {
          const isSelected = building.id === selectedId;
          return (
            <button
              key={building.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelect(building.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold ${isSelected ? 'border-blue bg-blue-light text-blue' : 'border-line bg-surface text-primary hover:bg-surface-subtle'}`}
            >
              <Building2 size={14} aria-hidden />
              {building.name}
              <span className="font-mono font-normal tabular-nums opacity-80">{buildingProgress(building.id, stages)}%</span>
            </button>
          );
        })}
        {canEdit && (
          <Button size="sm" className="ml-auto" icon={<Settings2 size={14} aria-hidden />} onClick={onManage}>Manage buildings</Button>
        )}
      </div>
      {selected && (
        <p className="mt-2.5 mb-0 text-xs text-muted"><strong className="text-primary">{selected.name}</strong> · {floorRange(selected)}</p>
      )}
    </div>
  );
}
