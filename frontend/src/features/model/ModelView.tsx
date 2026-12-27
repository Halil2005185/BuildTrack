import { t } from '../../i18n';
import { useEffect, useRef, useState } from 'react';
import type { RoomView } from './viewer/findRooms';
import { Viewer, type PickedElement, type ViewerBuilding } from './viewer/Viewer';

interface ModelViewProps {
  buildings: ViewerBuilding[];
  /** null = the whole site */
  openId: string | null;
  /** Level of the open building (index in its model); null = the whole building */
  openLevel: number | null;
  surroundings: boolean;
  /** During the tour the camera moves by itself: around the building, or in this room. */
  tour?: { room?: RoomView } | null;
  onOpenBuilding: (id: string) => void;
  onPick: (element: PickedElement | null) => void;
  /** A GLB file that this browser can't show. */
  onDesignProblem: (message: string) => void;
}

// The 3D canvas. The drawing itself is in viewer/Viewer.ts.
export function ModelView({ buildings, openId, openLevel, surroundings, tour = null, onOpenBuilding, onPick, onDesignProblem }: ModelViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const events = useRef({ onOpenBuilding, onPick, onDesignProblem });
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    events.current = { onOpenBuilding, onPick, onDesignProblem };
  });

  useEffect(() => {
    let created: Viewer | null = null;
    // Started in the next frame, when the box has its size.
    const start = requestAnimationFrame(() => {
      try {
        created = new Viewer(host.current!, {
          onOpenBuilding: (id) => events.current.onOpenBuilding(id),
          onPick: (element) => events.current.onPick(element),
          onDesignProblem: (message) => events.current.onDesignProblem(message),
        });
        setViewer(created);
      } catch (error) {
        console.error(error);
        setFailed(true);
      }
    });
    return () => {
      cancelAnimationFrame(start);
      created?.dispose();
      setViewer(null);
    };
  }, []);

  useEffect(() => viewer?.setBuildings(buildings), [viewer, buildings]);
  useEffect(() => viewer?.openBuilding(openId), [viewer, openId]);
  useEffect(() => viewer?.openFloor(openLevel), [viewer, openId, openLevel]);
  useEffect(() => viewer?.showSurroundings(surroundings), [viewer, surroundings]);
  useEffect(() => viewer?.setTour(tour), [viewer, tour]);   // last: it decides where the camera goes

  return (
    <div ref={host} className="relative h-full w-full" role="img" aria-label={t('3D model of the buildings')}>
      {failed && <p className="m-0 grid h-full place-items-center px-6 text-center text-sm text-muted">{t('This browser can\'t show 3D. Try another browser, or turn on hardware acceleration.')}</p>}
    </div>
  );
}
