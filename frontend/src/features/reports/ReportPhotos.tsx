import { t } from '../../i18n';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useDeletePhoto, useReportPhoto } from '../../hooks/useReports';
import type { Report } from '../../types/report';

interface PhotoProps {
  report: Report;
  photoId: string;
  alt: string;
  className: string;
  /** Load it at once, not only when it is scrolled into view. */
  now?: boolean;
}

export function ReportPhoto({ report, photoId, alt, className, now = false }: PhotoProps) {
  const place = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(now || !('IntersectionObserver' in window));
  const photo = useReportPhoto(report.project_id, report.id, photoId, seen);

  useEffect(() => {
    if (seen || !place.current) return;
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && setSeen(true), { rootMargin: '300px' });
    observer.observe(place.current);
    return () => observer.disconnect();
  }, [seen]);

  if (photo.data) return <BlobImage blob={photo.data} alt={alt} className={className} />;
  return <div ref={place} className={`grid place-items-center bg-surface-subtle text-center text-xs text-muted ${className}`}>{photo.isError ? t('Not loaded') : ''}</div>;
}

/** The address of the photo only lives as long as the picture is on the page, so the memory is free again. */
function BlobImage({ blob, alt, className }: { blob: Blob; alt: string; className: string }) {
  const image = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const url = URL.createObjectURL(blob);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return <img ref={image} alt={alt} className={className} />;
}

/** Small photos under a report; a click makes one big. */
export function ReportPhotos({ report, canDelete }: { report: Report; canDelete: boolean }) {
  const [shown, setShown] = useState<number | null>(null);
  const remove = useDeletePhoto(report.project_id, report.id);
  const ids = report.photo_ids;
  if (ids.length === 0) return null;
  const at = shown === null ? null : Math.min(shown, ids.length - 1);   // the last one may have been deleted
  const alt = (i: number) => t('{0}, photo {1} of {2}', report.title, i + 1, ids.length);

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        {ids.map((id, i) => (
          <button key={id} type="button" onClick={() => setShown(i)} aria-label={t('Open {0}', alt(i))} className="cursor-pointer overflow-hidden rounded-md border border-line bg-transparent p-0">
            <ReportPhoto report={report} photoId={id} alt="" className="block size-24 object-cover max-sm:size-20" />
          </button>
        ))}
      </div>
      {at !== null && (
        <Modal title={report.title} size="lg" onClose={() => { setShown(null); remove.reset(); }}>
          <ReportPhoto key={ids[at]} report={report} photoId={ids[at]} alt={alt(at)} now className="block max-h-[60vh] min-h-40 w-full object-contain" />
          <div className="mt-4 flex items-center gap-2">
            <Button aria-label={t('Photo before')} disabled={at === 0} onClick={() => setShown(at - 1)}><ChevronLeft size={16} className="rtl:-scale-x-100" aria-hidden /></Button>
            <span className="text-sm text-muted tabular-nums">{t('{0} of {1}', at + 1, ids.length)}</span>
            <Button aria-label={t('Next photo')} disabled={at === ids.length - 1} onClick={() => setShown(at + 1)}><ChevronRight size={16} className="rtl:-scale-x-100" aria-hidden /></Button>
            {canDelete && (
              <Button variant="danger" className="ms-auto" disabled={remove.isPending}
                onClick={() => { if (window.confirm(t('Delete this photo?'))) remove.mutate(ids[at], { onSuccess: () => { if (ids.length === 1) setShown(null); } }); }}>
                {remove.isPending ? t('Deleting…') : t('Delete photo')}
              </Button>
            )}
          </div>
          {remove.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(remove.error)}</p>}
        </Modal>
      )}
    </>
  );
}
