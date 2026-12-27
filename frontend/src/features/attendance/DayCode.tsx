import { t } from '../../i18n';
import { useState } from 'react';
import { Printer, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { getErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Panel } from '../../components/ui/Panel';
import { useCreateAttendanceCode } from '../../hooks/useAttendance';
import { formatDate } from '../../utils/format';

// Today's QR code: make it, print it, replace it.
export function DayCode({ projectId, projectName, today, code }: { projectId: string; projectName: string; today: string; code: string | null }) {
  const createCode = useCreateAttendanceCode(projectId);
  const [replacing, setReplacing] = useState(false);
  const phonesCantOpen = ['localhost', '127.0.0.1'].includes(window.location.hostname);

  if (!code) {
    return (
      <Panel title={t('QR code of today')}>
        <p className="mt-0 mb-4 text-sm leading-normal text-muted">{t('Make the code and put it at the entrance. Workers scan it with their phone when they arrive and when they leave.')}</p>
        <Button variant="primary" icon={<QrCode size={16} aria-hidden />} disabled={createCode.isPending} onClick={() => createCode.mutate()}>
          {createCode.isPending ? t('Creating…') : t('Create QR code')}
        </Button>
        {createCode.isError && <p className="mt-3 mb-0 text-xs text-danger" role="alert">{getErrorMessage(createCode.error)}</p>}
      </Panel>
    );
  }

  return (
    <Panel title={t('QR code of today')}>
      <div className="print-area flex flex-col items-center gap-3 bg-white text-center">
        <QRCodeSVG value={`${window.location.origin}/attendance/${code}`} title={t('QR code for the attendance of today')} size={256} marginSize={2} className="h-auto w-full max-w-[280px]" />
        <div>
          <p className="m-0 text-base font-bold">{projectName}</p>
          <p className="mt-0.5 mb-0 text-sm text-muted">{formatDate(today)}</p>
        </div>
      </div>
      {phonesCantOpen && (
        <p className="mt-4 mb-0 rounded-md bg-warning-light p-3 text-xs leading-normal text-warning" role="note">{t('Phones can\'t open “localhost”. Start the site with “npm run dev:phone” and open its Network address here.')}</p>
      )}
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button size="sm" icon={<Printer size={14} aria-hidden />} onClick={() => window.print()}>{t('Print')}</Button>
        <Button size="sm" onClick={() => setReplacing(true)}>{t('Replace code')}</Button>
      </div>
      {replacing && (
        <ConfirmDialog title={t('Replace the QR code')} confirmLabel={t('Replace')} pendingLabel={t('Replacing…')} isPending={createCode.isPending} onClose={() => setReplacing(false)}
          onConfirm={async () => { await createCode.mutateAsync(); setReplacing(false); }}>
          <p>{t('The code that is printed or shown now stops working. The times already recorded are kept.')}</p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}
