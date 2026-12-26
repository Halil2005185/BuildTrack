import employeePicture from '../../assets/login/employee.webp';
import engineerPicture from '../../assets/login/engineer.webp';
import ownerPicture from '../../assets/login/owner.webp';

// Who is logging in. It only changes the words and the picture of the login page:
// what someone can open is decided by the role of their account, on the server.
export const loginKinds = {
  employee: {
    label: 'Employee',
    headline: 'Ready for work?',
    text: 'Log in to scan the QR code of the site and see your work days.',
    picture: employeePicture,
    focus: '50% 92%',
  },
  engineer: {
    label: 'Engineer / Admin',
    headline: 'The whole site at a glance.',
    text: 'Log in to manage your projects, costs, reports and attendance.',
    picture: engineerPicture,
    focus: '50% 70%',
  },
  owner: {
    label: 'Project owner',
    headline: 'See your building before it is finished.',
    text: 'Log in to follow the progress of your project and walk through it in 3D.',
    picture: ownerPicture,
    focus: '50% 60%',
  },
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
