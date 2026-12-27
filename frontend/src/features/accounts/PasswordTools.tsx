import { t } from '../../i18n';
import { useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { fieldClass, generatePassword } from './formHelpers';

// Password input with "Show" and "Generate" buttons.
export function PasswordField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [visible, setVisible] = useState(false);
  const smallButton = 'shrink-0 cursor-pointer rounded-md border border-line bg-surface px-2.5 text-xs font-semibold text-primary hover:bg-surface-subtle';
  return (
    <label className={fieldClass}>
      <span>{label}</span>
      <div className="flex gap-1.5">
        <input required minLength={8} maxLength={100} type={visible ? 'text' : 'password'} autoComplete="new-password" value={value} onChange={(e) => onChange(e.target.value)} placeholder={t('At least 8 characters')} />
        <button type="button" className={smallButton} onClick={() => setVisible(!visible)}>{visible ? t('Hide') : t('Show')}</button>
        <button type="button" className={smallButton} onClick={() => { onChange(generatePassword()); setVisible(true); }}>{t('Generate')}</button>
      </div>
    </label>
  );
}

// Shown after an account is created or a password is changed, so it can be passed on.
export function CredentialsBox({ email, password }: { email: string; password: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(t('Email: {0}\nPassword: {1}', email, password));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="rounded-md border border-line bg-surface-subtle p-3.5">
      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        <span className="text-muted">{t('Email')}</span><strong className="break-all">{email}</strong>
        <span className="text-muted">{t('Password')}</span><strong className="font-mono">{password}</strong>
      </div>
      <Button size="sm" className="mt-3" icon={<Copy size={14} aria-hidden />} onClick={() => void copy()}>{copied ? t('Copied') : t('Copy login details')}</Button>
      <p className="mt-2.5 mb-0 text-xs text-muted">{t('Give these to the person. The password is not shown again, but it can be reset later.')}</p>
    </div>
  );
}
