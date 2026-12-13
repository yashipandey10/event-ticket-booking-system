import {
  AxiosError,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';
import { vi } from 'vitest';
import { api } from '../../src/api/client';

export const adapter = vi.fn<AxiosAdapter>();
export const customer = {
  id: 'customer-1',
  email: 'customer@example.test',
  role: 'customer',
} as const;

export function response(
  config: InternalAxiosRequestConfig,
  data: unknown,
  status = 200,
) {
  const result = {
    config,
    data,
    status,
    statusText: String(status),
    headers: {},
  };
  if (status >= 400)
    return Promise.reject(
      new AxiosError('Request failed', undefined, config, undefined, result),
    );
  return Promise.resolve(result);
}

export function resetHttp(path = '/') {
  window.history.replaceState(null, '', path);
  sessionStorage.clear();
  adapter.mockReset();
  adapter.mockImplementation((config) =>
    response(config, { events: [], bookings: [] }),
  );
  api.defaults.adapter = adapter;
}

export function seedSession(
  role: 'customer' | 'admin' = 'customer',
  expiresAt = Date.now() + 60000,
) {
  sessionStorage.setItem(
    'eventora.session',
    JSON.stringify({
      token: 'fixture-token',
      user: { ...customer, role },
      expiresAt,
    }),
  );
}
