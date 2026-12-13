import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { App } from '../../src/app';
import { SessionProvider, useSession } from '../../src/auth/session';
import {
  adapter,
  customer,
  resetHttp,
  response,
  seedSession,
} from '../support/http';

beforeEach(() => resetHttp());

function credentials() {
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: customer.email },
  });
  fireEvent.change(screen.getByLabelText('Password', { selector: 'input' }), {
    target: { value: 'fixture passphrase' },
  });
}

test('protects booking history and returns to it when login succeeds', async () => {
  resetHttp('/bookings');
  adapter.mockImplementation((config) =>
    response(
      config,
      config.url === '/auth/login'
        ? { token: 'fixture-token', user: customer, expiresIn: 900 }
        : { bookings: [] },
    ),
  );
  render(<App />);
  expect(
    await screen.findByRole('heading', { name: 'Sign in' }),
  ).toBeInTheDocument();
  credentials();
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(
    screen.getByLabelText('Password', { selector: 'input' }),
  ).toHaveAttribute('type', 'text');
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(
    await screen.findByRole('heading', { name: 'My bookings' }),
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe('/bookings');
  expect(sessionStorage.getItem('eventora.session')).toContain('fixture-token');
});

test('validates fields, then displays a server login error without losing the entered email', async () => {
  resetHttp('/login');
  adapter.mockImplementation((config) =>
    response(config, { error: 'Invalid email or password' }, 401),
  );
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(screen.getByLabelText('Email address')).toHaveAccessibleDescription(
    'Enter a valid email address.',
  );
  expect(adapter).not.toHaveBeenCalled();
  credentials();
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Invalid email or password',
  );
  expect(screen.getByLabelText('Email address')).toHaveValue(customer.email);
});

test('registers a customer and directs them to sign in', async () => {
  resetHttp('/register');
  adapter.mockImplementation((config) =>
    response(config, { user: customer }, 201),
  );
  render(<App />);
  credentials();
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Account created',
  );
  expect(window.location.pathname).toBe('/login');
  expect(adapter.mock.calls[0][0].url).toBe('/auth/register');
  expect(JSON.parse(adapter.mock.calls[0][0].data)).toEqual({
    email: customer.email,
    password: 'fixture passphrase',
  });
});

test('restores a tab session, hides admin navigation from customers, and clears it on logout', async () => {
  resetHttp('/admin');
  seedSession();
  render(<App />);
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Administrator access is required',
  );
  expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(
    await screen.findByRole('heading', { name: 'Sign in' }),
  ).toBeInTheDocument();
  expect(sessionStorage.getItem('eventora.session')).toBeNull();
});

test('admits an administrator and rejects a stored expired session', async () => {
  resetHttp('/admin');
  seedSession('admin');
  const view = render(<App />);
  expect(
    screen.getByRole('heading', { name: 'Manage events' }),
  ).toBeInTheDocument();
  view.unmount();
  seedSession('admin', Date.now() - 1);
  render(<App />);
  expect(
    await screen.findByRole('heading', { name: 'Sign in' }),
  ).toBeInTheDocument();
  expect(sessionStorage.getItem('eventora.session')).toBeNull();
});

test('clears the current session when a bearer request receives 401', async () => {
  seedSession();
  adapter.mockImplementation((config) =>
    response(config, { error: 'Authentication required' }, 401),
  );
  function Probe() {
    const { session, request } = useSession();
    return session ? (
      <button
        onClick={() => void request({ url: '/events' }).catch(() => undefined)}
      >
        Load
      </button>
    ) : (
      <p>Signed out</p>
    );
  }
  render(
    <SessionProvider>
      <Probe />
    </SessionProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Load' }));
  expect(await screen.findByText('Signed out')).toBeInTheDocument();
  expect(adapter.mock.calls[0][0].headers.get('Authorization')).toBe(
    'Bearer fixture-token',
  );
  expect(sessionStorage.getItem('eventora.session')).toBeNull();
});
