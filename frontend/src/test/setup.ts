import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { useAuthStore } from '../store/authStore';

// jsdom has no layout, so it doesn't scroll.
Element.prototype.scrollIntoView = () => {};

beforeEach(() => {
  localStorage.clear();
  useAuthStore.getState().logout();
});
afterEach(cleanup);
