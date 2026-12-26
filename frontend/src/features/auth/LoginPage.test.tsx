import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth';
import { logInAs, person, show } from '../../test/render';
import { LoginPage } from './LoginPage';

vi.mock('../../api/auth');

const page = (
  <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/" element={<p>All projects</p>} />
    <Route path="/attendance/:code" element={<p>Scanned</p>} />
  </Routes>
);
const choice = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });

async function logIn() {
  await userEvent.type(screen.getByLabelText('Email'), ' khalil@example.com');
  await userEvent.type(screen.getByLabelText('Password'), 'secret-pass');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.mocked(authApi.login).mockImplementation(async () => {
      logInAs('EMPLOYEE');
      return person('EMPLOYEE');
    });
  });

  it('logs in and remembers who is using this device', async () => {
    const first = show(page, '/login');
    await userEvent.click(choice('Project owner'));
    await logIn();
    expect(await screen.findByText('All projects')).toBeTruthy();
    expect(vi.mocked(authApi.login).mock.calls[0][0]).toEqual({ email: 'khalil@example.com', password: 'secret-pass' });

    first.unmount();
    const { useAuthStore } = await import('../../store/authStore');
    useAuthStore.getState().logout();
    show(page, '/login');
    expect(choice('Project owner').checked).toBe(true);
  });

  it('goes back to the scanned QR code, with Employee chosen', async () => {
    show(page, { pathname: '/login', state: { from: '/attendance/abcdefghijkl' } });
    expect(choice('Employee').checked).toBe(true);
    await logIn();
    expect(await screen.findByText('Scanned')).toBeTruthy();
  });

  it('shows why it did not work', async () => {
    vi.mocked(authApi.login).mockRejectedValue(new Error('Wrong email or password'));
    show(page, '/login');
    await logIn();
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Wrong email or password'));
  });
});
