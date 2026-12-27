import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore, type User, type UserRole } from '../store/authStore';

export const person = (role: UserRole, name = 'Khalil Saleh'): User => ({
  id: role, name, email: 'khalil@example.com', role, company_id: 'company', company_name: 'Noor', company_currency: 'USD', is_active: true, created_at: '2026-01-01',
});

export const logInAs = (role: UserRole) => useAuthStore.getState().setAuth(person(role), 'token');

/** Shows a part of the app on an address, with its own empty cache. */
export function show(ui: ReactNode, path: string | { pathname: string; state: unknown } = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}
