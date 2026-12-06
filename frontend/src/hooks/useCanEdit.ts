import { useAuthStore } from '../store/authStore';

// Manage projects: create, edit, delete projects and stages. ENGINEER and ADMIN.
// OWNER accounts are read-only.
export function useCanEdit(): boolean {
  const role = useAuthStore((state) => state.user?.role);
  return role === 'ENGINEER' || role === 'ADMIN';
}

// Record site work: tick floors, add costs, write reports.
// ENGINEER, ADMIN, and EMPLOYEE (site workers added by an engineer).
export function useCanRecordWork(): boolean {
  const role = useAuthStore((state) => state.user?.role);
  return role === 'ENGINEER' || role === 'ADMIN' || role === 'EMPLOYEE';
}
