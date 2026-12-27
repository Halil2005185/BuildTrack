import { t } from '../i18n';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchMe } from '../api/auth';
import { useAuthStore } from '../store/authStore';
import { ErrorState, LoadingState } from '../components/ui/QueryState';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const token = useAuthStore((state) => state.token);
  const location = useLocation();

  // Confirm once per app start that the saved token is still valid.
  // A 401 here is handled by the axios interceptor (logout + redirect to /login).
  const me = useQuery({
    queryKey: ['auth', 'me', token],
    queryFn: fetchMe,
    enabled: !!token,
    staleTime: Infinity,
    retry: false,
  });

  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  if (me.isPending) {
    return <div className="mx-auto max-w-lg p-6"><LoadingState label={t('Checking your session…')} /></div>;
  }
  if (me.isError) {
    return <div className="mx-auto max-w-lg p-6"><ErrorState error={me.error} onRetry={() => void me.refetch()} /></div>;
  }

  return <>{children}</>;
}
