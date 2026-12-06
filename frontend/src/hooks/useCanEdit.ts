import { useAuthStore } from '../store/authStore';

function useRole() {
  return useAuthStore((state) => state.user?.role);
}

// Manage projects: create, edit, delete projects, stages and the estimation.
export function useCanEdit(): boolean {
  const role = useRole();
  return role === 'COMPANY_ADMIN' || role === 'ENGINEER';
}

// Record site work: tick floors, add costs, write reports.
export function useCanRecordWork(): boolean {
  const role = useRole();
  return role === 'COMPANY_ADMIN' || role === 'ENGINEER' || role === 'EMPLOYEE';
}

// Manage the company's accounts (the Team page).
export function useIsCompanyAdmin(): boolean {
  return useRole() === 'COMPANY_ADMIN';
}

// The platform admin: manages companies, sees no project data.
export function useIsPlatformAdmin(): boolean {
  return useRole() === 'ADMIN';
}
