import { known, plural, t } from '../../i18n';
import { dateAt, formatDate, todayInput } from '../../utils/format';
import { Rich } from '../../i18n/rich';
import { stageName } from '../../utils/stages';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Clapperboard, Pause, Play, Trash2, Upload, X } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { useLayout } from '../../app/layoutContext';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PageIntro } from '../../components/ui/PageIntro';
import { Panel } from '../../components/ui/Panel';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useCanEdit } from '../../hooks/useCanEdit';
import { useDeleteModel, useModelFiles, useModels, useUploadModel } from '../../hooks/useModels';
import { useDesignFiles, useDesigns } from '../../hooks/useDesigns';
import { useProject } from '../../hooks/useProjects';
import { useStages, useUpdateBuilding } from '../../hooks/useStages';
import type { BuildingModel } from '../../types/model';
import type { Project } from '../../types/project';
import type { Building, Stage } from '../../types/stage';
import { buildingProgress, floorLabel, floorRange } from '../../utils/floors';
import { ifcFileProblem } from '../../utils/ifcFile';
import { DesignFile } from './DesignFile';
import { ModelView } from './ModelView';
import { makeTour, type TourStop } from './tour';
import { TourBar } from './TourBar';
import { floorProgress, progressLook, showFinished, stageTypeOf } from './progress';
import { simpleModel } from './viewer/simpleModel';
import type { PickedElement, ViewerBuilding } from './viewer/Viewer';

// The site in 3D. Buildings with an IFC file show their real shape, the others a plain one with the
// right number of floors. In "Progress" the model follows the floors ticked in project management.
export default function ModelPage() {
  const { projectId } = useParams();
  const { goTo } = useLayout();
  const project = useProject(projectId);
  const stages = useStages(projectId);
  const models = useModels(projectId);

  if (!projectId || project.isPending || stages.isPending || models.isPending) {
    return <div className="flex flex-col gap-5"><PageIntro eyebrow={t('3D MODEL')} title={t('3D model')} /><LoadingState label={t('Loading the site…')} /></div>;
  }
  if (project.isError || stages.isError || models.isError) {
    return (
      <div className="flex flex-col gap-5">
        <PageIntro eyebrow={t('3D MODEL')} title={t('3D model')} />
        <ErrorState error={project.error ?? stages.error ?? models.error} onRetry={() => { void project.refetch(); void stages.refetch(); void models.refetch(); }} />
      </div>
    );
  }
  if (stages.data.buildings.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        <PageIntro eyebrow={t('3D MODEL')} title={project.data.name} />
        <Panel>
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <p className="m-0 text-sm font-semibold text-primary">{t('This site has no buildings yet')}</p>
            <p className="m-0 max-w-md text-xs text-muted">{t('Add the buildings and their floors first. They appear here right away, and you can add an IFC file to each one later.')}</p>
            <Button variant="primary" onClick={() => goTo('buildings', projectId)}>{t('Go to Buildings')}</Button>
          </div>
        </Panel>
      </div>
    );
  }
  return <SiteModel key={projectId} project={project.data} buildings={stages.data.buildings} stages={stages.data.stages} models={models.data} />;
}

const dayMs = 86400000;
const toDay = (date: string) => Math.floor(Date.parse(date.slice(0, 10)) / dayMs);
const fromDay = (day: number) => new Date(day * dayMs).toISOString().slice(0, 10);

function SiteModel({ project, buildings, stages: saved, models }: { project: Project; buildings: Building[]; stages: Stage[]; models: BuildingModel[] }) {
  // The days on the calendar of the site: at 01:00 in Istanbul it is still yesterday in the times of the server.
  const stages = useMemo(() => saved.map((stage) => ({ ...stage, floors: stage.floors.map((floor) => ({ ...floor, doneAt: floor.doneAt && dateAt(new Date(floor.doneAt), project.time_zone) })) })), [saved, project.time_zone]);
  const navigate = useNavigate();
  const canEdit = useCanEdit();
  const files = useModelFiles(project.id, models);

  const [openId, setOpenId] = useState<string | null>(buildings.length === 1 ? buildings[0].id : null);
  const [openLevel, setOpenLevel] = useState<number | null>(null);
  const [mode, setMode] = useState<'progress' | 'finished'>(() =>
    // A new site has nothing built yet: show what it will look like.
    stages.some((stage) => stage.floors.some((f) => f.isDone)) ? 'progress' : 'finished');
  const [surroundings, setSurroundings] = useState(false);
  const [picked, setPicked] = useState<PickedElement | null>(null);
  const [day, setDay] = useState<number | null>(null);   // null = today
  const [tour, setTour] = useState<{ stops: TourStop[]; at: number } | null>(null);
  const view = tour ? 'finished' : mode;   // the tour shows the complete design

  const designs = useDesigns(project.id);
  const designList = useMemo(() => designs.data ?? [], [designs.data]);
  const designFiles = useDesignFiles(project.id, designList, view === 'finished');
  const [designProblem, setDesignProblem] = useState('');

  // The timeline goes from the first finished floor (or the start of the project) to today.
  const today = toDay(todayInput(project.time_zone));
  const firstDay = useMemo(() => {
    const done = stages.flatMap((s) => s.floors).flatMap((f) => (f.isDone && f.doneAt ? [toDay(f.doneAt)] : []));
    return Math.min(toDay(project.start_date), today - 1, ...done.map((d) => d - 1));
  }, [stages, project.start_date, today]);

  const shown = useMemo<ViewerBuilding[]>(() => buildings.map((building) => {
    const at = models.findIndex((m) => m.building_id === building.id);
    const file = files.files[at];
    return {
      id: building.id,
      name: building.name,
      note: `${buildingProgress(building.id, stages)}%`,
      data: file ?? plainModel(building.floors, building.basements),
      siteId: file && models[at].summary.siteId,
      place: file && models[at].summary.place,
      design: view === 'finished' ? designFiles.files[designList.findIndex((d) => d.building_id === building.id)] : undefined,
      look: view === 'finished' ? showFinished : progressLook(building, stages, day === null ? undefined : fromDay(day)),
    };
  }), [buildings, stages, models, files.files, view, day, designList, designFiles.files]);

  const open = buildings.find((b) => b.id === openId) ?? null;
  const openModel = models.find((m) => m.building_id === openId);
  const openData = shown.find((b) => b.id === openId)?.data;

  const realPlaces = models.length === buildings.length && !!models[0]?.summary.siteId && models.every((m) => m.summary.siteId === models[0].summary.siteId);

  const openBuilding = useCallback((id: string | null) => {
    setOpenId(id);
    setOpenLevel(null);
    setPicked(null);
  }, []);
  function openFloor(level: number | null) {
    setOpenLevel(level);
    setPicked(null);
  }

  function startTour() {
    setPicked(null);
    setTour({ stops: makeTour(project, buildings, new Map(shown.map((b) => [b.id, b.data])), openId), at: 0 });
  }
  const goToStop = useCallback((at: number) => setTour((now) => now && { ...now, at }), []);
  const closeTour = useCallback(() => setTour(null), []);
  const stop = tour?.stops[tour.at];

  return (
    <div className="flex flex-col gap-5 max-sm:gap-3.5">
      <PageIntro
        eyebrow={t('3D MODEL')}
        title={project.name}
        subtitle={open ? `${open.name} · ${floorRange(open)}` : realPlaces ? t('Click a building to open it.') : t('Click a building to open it. Their places on the site are not the real ones.')}
        action={open && (
          <Button icon={<ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden />} onClick={() => navigate(`/projects/${project.id}/management/${open.id}`)}>{t('Stages & floors')}</Button>
        )}
      />

      <Panel>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {buildings.length > 1 && (
            <div className="flex max-w-full gap-1 overflow-x-auto" role="group" aria-label={t('Building')}>
              <Choice active={openId === null} onClick={() => openBuilding(null)}>{t('All buildings')}</Choice>
              {buildings.map((b) => <Choice key={b.id} active={openId === b.id} onClick={() => openBuilding(b.id)}>{b.name}</Choice>)}
            </div>
          )}
          <div className="ms-auto flex flex-wrap items-center gap-2 max-sm:ms-0">
            {open && (openModel?.summary.siteId || openData?.meshes.some((m) => m.level < 0)) && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-muted">
                <input type="checkbox" className="accent-brand" checked={surroundings} onChange={(e) => setSurroundings(e.target.checked)} />{t('Surroundings')}</label>
            )}
            <Button size="sm" className="min-h-8" icon={<Clapperboard size={14} aria-hidden />} disabled={files.isLoading} onClick={startTour}>{t('Tour')}</Button>
            <div className="flex gap-1" role="group" aria-label={t('What to show')}>
              <Choice active={mode === 'progress'} onClick={() => setMode('progress')}>{t('Progress')}</Choice>
              <Choice active={mode === 'finished'} onClick={() => setMode('finished')}>{t('Finished building')}</Choice>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_280px] gap-4 max-lg:grid-cols-1">
          <div className="min-w-0">
            <div className={tour ? 'fixed inset-0 z-[90] bg-primary' : 'relative h-[620px] overflow-hidden rounded-md border border-line bg-surface-subtle max-lg:h-[460px]'}>
              <ModelView
                buildings={shown}
                openId={stop ? stop.buildingId : openId}
                openLevel={stop ? stop.level : openLevel}
                surroundings={surroundings || !!stop}
                tour={stop ?? null}
                onOpenBuilding={openBuilding}
                onPick={setPicked}
                onDesignProblem={setDesignProblem}
              />
              {(files.isLoading || designFiles.isLoading) && !tour && <p className="pointer-events-none absolute top-3 start-3 m-0 rounded-md bg-surface px-3 py-2 text-xs text-muted" role="status">{t('Loading the 3D models…')}</p>}
              {tour && <TourBar stops={tour.stops} at={tour.at} loading={designFiles.isLoading} onGo={goToStop} onClose={closeTour} />}
              {picked && open && <PickedCard picked={picked} building={open} stages={stages} onClose={() => setPicked(null)} />}
            </div>
            {files.error && <p className="mt-2 mb-0 text-xs text-danger" role="alert">{t('A 3D model could not be loaded:')}{' '}{getErrorMessage(files.error)}</p>}
            {(designFiles.error || designProblem) && <p className="mt-2 mb-0 text-xs text-danger" role="alert">{designProblem || t('A realistic design could not be loaded: {0}', getErrorMessage(designFiles.error))}</p>}
            {mode === 'progress' && (
              <>
                <Timeline first={firstDay} today={today} day={day} onChange={setDay} />
                <Legend />
              </>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            {open && openData ? (
              <>
                <section>
                  <h2 className="m-0 mb-2 text-base font-bold text-primary">{t('Floors')}</h2>
                  <ul className="m-0 flex max-h-[430px] list-none flex-col gap-1 overflow-y-auto p-0">
                    <FloorRow label={t('Whole building')} percent={buildingProgress(open.id, stages)} active={openLevel === null} onClick={() => openFloor(null)} />
                    {openData.levels.map((level, index) => ({ level, index })).reverse().map(({ level, index }) => {
                      if (level.floor === null) return null;
                      const known = level.floor >= -open.basements && level.floor < open.floors;
                      return (
                        <FloorRow key={index} label={floorLabel(level.floor)} percent={known ? floorProgress(open, stages, level.floor) : null}
                          active={openLevel === index} onClick={() => openFloor(openLevel === index ? null : index)} />
                      );
                    })}
                  </ul>
                </section>
                <ModelFile key={open.id} project={project} building={open} model={openModel} canEdit={canEdit} />
                {canEdit && (
                  <DesignFile key={`${open.id}-design`} projectId={project.id} building={open} design={designList.find((d) => d.building_id === open.id)}
                    loadError={designs.error} onUploaded={() => { setDesignProblem(''); setMode('finished'); }} />
                )}
              </>
            ) : (
              <section>
                <h2 className="m-0 mb-2 text-base font-bold text-primary">{t('Buildings')}</h2>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {buildings.map((b) => (
                    <FloorRow key={b.id} label={b.name} note={models.some((m) => m.building_id === b.id) ? t('IFC file') : t('Simple shape')}
                      percent={buildingProgress(b.id, stages)} active={false} onClick={() => openBuilding(b.id)} />
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}

// The plain buildings are kept, so that ticking a floor doesn't build them again.
const plainModels = new Map<string, ReturnType<typeof simpleModel>>();
function plainModel(floors: number, basements: number) {
  const key = `${floors}|${basements}`;
  let model = plainModels.get(key);
  if (!model) plainModels.set(key, (model = simpleModel(floors, basements)));
  return model;
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
      className={`min-h-8 cursor-pointer whitespace-nowrap rounded-md border px-3 text-xs font-semibold ${active ? 'border-primary bg-primary !text-white' : 'border-line bg-surface text-primary hover:bg-surface-subtle'}`}>
      {children}
    </button>
  );
}

function FloorRow({ label, note, percent, active, onClick }: { label: string; note?: string; percent: number | null; active: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" aria-pressed={active} onClick={onClick}
        className={`grid w-full cursor-pointer grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 rounded-md border px-3 py-2 text-start ${active ? 'border-brand bg-brand-light' : 'border-line bg-surface hover:bg-surface-subtle'}`}>
        <span className="min-w-0 text-sm font-semibold text-primary">{label}{note && <span className="ms-2 text-xs font-normal text-muted">{note}</span>}</span>
        <span className="font-mono text-xs leading-5 tabular-nums text-muted">{percent === null ? '—' : `${percent}%`}</span>
        <span className="col-span-2 h-1.5 overflow-hidden rounded-full border border-track-border bg-track"><span className="block h-full rounded-full bg-blue" style={{ width: `${percent ?? 0}%` }} /></span>
      </button>
    </li>
  );
}

const legend: [string, string][] = [
  ['#d9a44a', t('Formwork')], ['#a04a2c', t('Rebar')], ['#b1aea7', t('Concrete')], ['#a49a8d', t('Walls, no plaster yet')], ['#eee7dc', t('Finished')], ['#c9d9e6', t('Not built yet')],
];
function Legend() {
  return (
    <ul className="mt-3 mb-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-xs text-muted">
      {legend.map(([color, label]) => (
        <li key={label} className="flex items-center gap-1.5"><span className="size-3 rounded-sm border border-line" style={{ background: color }} />{label}</li>
      ))}
    </ul>
  );
}

// Drag to see the site on an earlier day, or play it from the start.
function Timeline({ first, today, day, onChange }: { first: number; today: number; day: number | null; onChange: (day: number | null) => void }) {
  const [playing, setPlaying] = useState(false);
  const current = day ?? today;
  const latest = useRef(current);
  useEffect(() => { latest.current = current; }, [current]);

  useEffect(() => {
    if (!playing) return;
    const step = Math.max(1, Math.round((today - first) / 80));
    const timer = setInterval(() => {
      const next = latest.current + step;
      if (next >= today) {
        onChange(null);
        setPlaying(false);
      } else {
        onChange(next);
      }
    }, 110);
    return () => clearInterval(timer);
  }, [playing, first, today, onChange]);

  return (
    <div className="mt-3 flex items-center gap-3">
      <Button size="sm" icon={playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
        onClick={() => { if (!playing && day === null) onChange(first); setPlaying(!playing); }}>
        {playing ? t('Pause') : t('Play')}
      </Button>
      <input type="range" className="min-w-0 flex-1 accent-brand" min={first} max={today} step={1} value={current}
        aria-label={t('Date')} aria-valuetext={fromDay(current)}
        onChange={(e) => { setPlaying(false); const value = Number(e.target.value); onChange(value >= today ? null : value); }} />
      <span className="w-24 text-end font-mono text-xs tabular-nums text-muted">{day === null ? t('Today') : fromDay(day)}</span>
    </div>
  );
}

// "IfcWallStandardCase" → "Wall"
function typeLabel(type: string): string {
  const name = type.replace(/^Ifc/i, '').replace(/(StandardCase|ElementedCase)$/, '');
  if (name === 'BuildingElementProxy' || name === 'FurnishingElement') return name === 'FurnishingElement' ? t('Furniture') : t('Element');
  return known(name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/ [A-Z]/g, (s) => s.toLowerCase()));
}

function PickedCard({ picked, building, stages, onClose }: { picked: PickedElement; building: Building; stages: Stage[]; onClose: () => void }) {
  const floor = picked.level.floor;
  const stageType = stageTypeOf(picked.part);
  const stage = stages.find((s) => s.building_id === building.id && s.type === stageType);
  const row = floor === null ? undefined : stage?.floors.find((f) => f.floor === floor);
  return (
    <div className="absolute bottom-3 start-3 max-w-[min(320px,calc(100%-24px))] rounded-md border border-line bg-surface p-3 pe-10 text-primary shadow-sm">
      <button type="button" aria-label={t('Close')} onClick={onClose} className="absolute top-1.5 end-1.5 grid size-8 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-muted hover:bg-surface-subtle"><X size={16} aria-hidden /></button>
      <p className="m-0 text-sm font-bold">{typeLabel(picked.type)} · {floor !== null ? floorLabel(floor) : picked.level.roof ? t('Roof') : t('Foundation')}</p>
      {picked.name && <p className="mt-1 mb-0 text-xs break-words text-muted">{picked.name.replace(/:\d+$/, '').replaceAll(':', ' · ')}</p>}
      {stage && row && (
        <p className="mt-2 mb-0 text-xs">{stageName(stage)}: <strong className={row.isDone ? 'text-success' : 'text-warning'}>{!row.isDone ? t('not finished on this floor') : row.doneAt ? t('finished on {0}', formatDate(row.doneAt)) : t('finished')}</strong></p>
      )}
    </div>
  );
}

// The IFC file of one building: upload, replace, delete.
function ModelFile({ project, building, model, canEdit }: { project: Project; building: Building; model?: BuildingModel; canEdit: boolean }) {
  const upload = useUploadModel(project.id);
  const remove = useDeleteModel(project.id);
  const updateBuilding = useUpdateBuilding(project.id);
  const input = useRef<HTMLInputElement>(null);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function send(file: File) {
    setError('');
    const problem = ifcFileProblem(file);
    if (problem) return setError(problem);
    setPercent(0);
    try {
      await upload.mutateAsync({ buildingId: building.id, file, onProgress: setPercent });
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  async function takeFloorsOfFile(floors: number, basements: number) {
    setError('');
    try {
      await updateBuilding.mutateAsync({ buildingId: building.id, data: { name: building.name, floors, basements } });
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  const found = model?.summary;
  const differs = found && (found.floors !== building.floors || found.basements !== building.basements);
  const loses = found && (found.floors < building.floors || found.basements < building.basements);

  return (
    <section className="border-t border-line pt-4">
      <h2 className="m-0 text-base font-bold text-primary">{t('Model file')}</h2>
      {model ? (
        <p className="mt-1.5 mb-0 text-xs leading-normal break-words text-muted">{model.file_name} · {plural(model.summary.elements, '1 element', '{0} elements')} · {t('uploaded {0}', formatDate(model.created_at))}</p>
      ) : (
        <p className="mt-1.5 mb-0 text-xs leading-normal text-muted">{t('This is a simple shape with the right number of floors.')}{' '}{canEdit ? t('Upload the building’s IFC file to see its real design.') : t('It gets its real design when an engineer uploads its IFC file.')}
        </p>
      )}

      {differs && canEdit && (
        <div className="mt-3 rounded-md border border-line bg-surface-subtle p-3 text-xs text-primary">
          <p className="m-0">{t('The file has {0} floors and {1} basements. {2} has {3} floors and {4} basements.', found.floors, found.basements, building.name, building.floors, building.basements)}</p>
          {loses && <p className="mt-1.5 mb-0 text-danger">{t('Removed floors lose their finished ticks.')}</p>}
          <Button size="sm" className="mt-2.5" disabled={updateBuilding.isPending} onClick={() => void takeFloorsOfFile(found.floors, found.basements)}>
            {updateBuilding.isPending ? t('Saving…') : t('Use the floors of the file')}
          </Button>
        </div>
      )}

      {canEdit && (
        <div className="mt-3 flex flex-wrap gap-2">
          <input ref={input} type="file" accept=".ifc" className="hidden" aria-label={t('IFC file')}
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void send(file); }} />
          <Button size="sm" variant="primary" icon={<Upload size={14} aria-hidden />} disabled={upload.isPending} onClick={() => input.current?.click()}>
            {upload.isPending ? (percent < 100 ? t('Uploading {0}%', percent) : t('Building the 3D model…')) : model ? t('Replace file') : t('Upload IFC file')}
          </Button>
          {model && !upload.isPending && <Button size="sm" variant="danger" aria-label={t('Delete the model file')} title={t('Delete the model file')} onClick={() => setDeleting(true)}><Trash2 size={14} aria-hidden /></Button>}
        </div>
      )}
      {error && <p className="mt-2 mb-0 text-xs text-danger" role="alert">{error}</p>}

      {deleting && (
        <ConfirmDialog title={t('Delete the model file')} isPending={remove.isPending} onClose={() => setDeleting(false)}
          onConfirm={async () => { await remove.mutateAsync(building.id); setDeleting(false); }}>
          <p><Rich text="Delete the 3D model of {0}? The building, its stages and its costs stay as they are." values={[<strong>{building.name}</strong>]} /></p>
        </ConfirmDialog>
      )}
    </section>
  );
}
