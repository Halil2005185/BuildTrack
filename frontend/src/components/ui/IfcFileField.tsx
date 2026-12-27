import { t } from '../../i18n';
import { FileBox, X } from 'lucide-react';

// Chooses an IFC file. The parent keeps the file and uploads it.
export function IfcFileField({ label, hint, file, disabled, onChange }: {
  label: string;
  hint: string;
  file: File | null;
  disabled?: boolean;
  onChange: (file: File | null) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-muted">
      <span>{label}</span>
      <div className="flex min-w-0 items-stretch gap-2">
        <label className={`flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md border border-dashed border-line bg-surface-subtle px-3 py-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${disabled ? 'opacity-60' : 'cursor-pointer hover:border-brand'}`}>
          <FileBox size={20} className="shrink-0 text-brand" aria-hidden />
          <span className="min-w-0">
            <span className="block text-sm break-words text-primary">{file ? file.name : t('Choose an .ifc file')}</span>
            <span className="block font-normal">{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : hint}</span>
          </span>
          <input type="file" accept=".ifc" className="sr-only" aria-label={label} disabled={disabled}
            onChange={(event) => { const chosen = event.target.files?.[0]; event.target.value = ''; if (chosen) onChange(chosen); }} />
        </label>
        {file && !disabled && (
          <button type="button" aria-label={t('Remove the file')} onClick={() => onChange(null)} className="grid w-11 shrink-0 cursor-pointer place-items-center rounded-md border border-line bg-surface text-primary hover:bg-surface-subtle"><X size={16} aria-hidden /></button>
        )}
      </div>
    </div>
  );
}
