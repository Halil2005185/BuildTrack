import { t } from '../../i18n';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import type { TourStop } from './tour';

interface TourBarProps {
  stops: TourStop[];
  at: number;
  loading: boolean;
  onGo: (at: number) => void;
  onClose: () => void;
}

const round = 'grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent !text-white hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

// The name of the stop and the buttons, on top of the 3D view. It moves to the next stop by itself.
export function TourBar({ stops, at, loading, onGo, onClose }: TourBarProps) {
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const playButton = useRef<HTMLButtonElement>(null);
  const stop = stops[at];
  const last = at === stops.length - 1;

  useEffect(() => { playButton.current?.focus(); }, []);

  useEffect(() => {
    if (!playing || loading) return;
    const timer = setTimeout(() => (last ? onClose() : onGo(at + 1)), stop.seconds * 1000);
    return () => clearTimeout(timer);
  }, [playing, loading, at, last, stop, onGo, onClose]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight' && !last) onGo(at + 1);
      if (event.key === 'ArrowLeft' && at > 0) onGo(at - 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [at, last, onGo, onClose]);

  return (
    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-gradient-to-t from-primary/85 to-transparent px-6 pt-24 pb-5 text-white pointer-events-none max-sm:flex-col max-sm:items-stretch max-sm:gap-2 max-sm:px-4 max-sm:pb-3">
      <div className="min-w-0" aria-live="polite">
        <h2 className="m-0 text-3xl font-bold tracking-[-.02em] max-sm:text-2xl">{stop.title}</h2>
        <p className="mt-1 mb-0 text-sm text-white/85">{loading ? t('Loading the design…') : stop.text}</p>
      </div>
      <div className="pointer-events-auto flex items-center gap-1 max-sm:justify-between">
        <button type="button" className={round} aria-label={t('Previous stop')} disabled={at === 0} onClick={() => onGo(at - 1)}><ChevronLeft size={22} className="rtl:-scale-x-100" aria-hidden /></button>
        <button ref={playButton} type="button" className={round} aria-label={playing ? t('Pause') : t('Play')} onClick={() => setPlaying(!playing)}>
          {playing ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
        </button>
        <button type="button" className={round} aria-label={t('Next stop')} disabled={last} onClick={() => onGo(at + 1)}><ChevronRight size={22} className="rtl:-scale-x-100" aria-hidden /></button>
        <span className="px-2 font-mono text-xs tabular-nums">{t('{0} of {1}', at + 1, stops.length)}</span>
        <button type="button" className={round} aria-label={t('Close the tour')} onClick={onClose}><X size={22} aria-hidden /></button>
      </div>
    </div>
  );
}
