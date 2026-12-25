import { useAuthStore } from '../store/authStore';

function useRole() {
  return useAuthStore((state) => state.user?.role);
}

// Manage projects: create, edit, delete projects, stages and the estimation, tick floors, add costs.
export function useCanEdit(): boolean {
  const role = useRole();
  return role === 'COMPANY_ADMIN' || role === 'ENGINEER';
}

// Site workers: they only read the reports.
export function useIsEmployee(): boolean {
  return useRole() === 'EMPLOYEE';
}

// Write reports. Employees can only read them.
export function useCanWriteReports(): boolean {
  const role = useRole();
  return role === 'COMPANY_ADMIN' || role === 'ENGINEER' || role === 'OWNER';
}

// Manage the company's accounts (the Team page).
export function useIsCompanyAdmin(): boolean {
  return useRole() === 'COMPANY_ADMIN';
}

// The platform admin: manages companies, sees no project data.
export function useIsPlatformAdmin(): boolean {
  return useRole() === 'ADMIN';
}
