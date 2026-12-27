import { t } from '../../i18n';

// Who is logging in. It only changes the words of the login page:
// what someone can open is decided by the role of their account, on the server.
export const loginKinds = {
  employee: { label: t('Employee'), text: t('Scan the QR code of the site and see your work days.') },
  engineer: { label: t('Engineer / Admin'), text: t('Manage your projects, costs, reports and attendance.') },
  owner: { label: t('Project owner'), text: t('Follow the progress of your project.') },
};

export type LoginKind = keyof typeof loginKinds;

const STORAGE_KEY = 'siteboard-login-kind';

/** The choice of the last time on this device. */
export function savedKind(): LoginKind | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved && Object.hasOwn(loginKinds, saved) ? (saved as LoginKind) : null;
  } catch {
    return null;
  }
}

export function saveKind(kind: LoginKind) {
  try {
    localStorage.setItem(STORAGE_KEY, kind);
  } catch {
    // Private windows may not allow it: then it is chosen again next time.
  }
}
