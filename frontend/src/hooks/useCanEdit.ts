import { useAuthStore } from '../store/authStore';

// OWNER accounts are read-only; ENGINEER and ADMIN can create, edit and delete.
export function useCanEdit(): boolean {
  const role = useAuthStore((state) => state.user?.role);
  return role === 'ENGINEER' || role === 'ADMIN';
}
