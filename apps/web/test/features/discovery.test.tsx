import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { InternalAxiosRequestConfig } from 'axios';
import { beforeEach, expect, test } from 'vitest';
import { App } from '../../src/app';
import { eventFixture } from '../support/events';
import { adapter, resetHttp, response, seedSession } from '../support/http';

beforeEach(() => {
  resetHttp();
  seedSession();
});

test('displays upcoming API events and submits combined filters using the contract', async () => {
  adapter.mockImplementation((config) =>
    response(config, { events: [eventFixture] }),
  );
  render(<App />);
  expect(
    await screen.findByRole('heading', { name: 'Late Night Jazz' }),
  ).toBeInTheDocument();
  expect(screen.getByText('City Hall')).toBeInTheDocument();
  expect(screen.getByText('₹499.50')).toBeInTheDocument();
  expect(screen.getByText('5 seats left')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Book Late Night Jazz' }),
  ).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Event name'), {
    target: { value: 'Jazz' },
  });
  fireEvent.change(screen.getByLabelText('Venue'), {
    target: { value: 'City' },
  });
  fireEvent.change(screen.getByLabelText('Category'), {
    target: { value: 'Music' },
  });
  fireEvent.change(screen.getByLabelText('From date'), {
    target: { value: '2040-05-01' },
  });
  fireEvent.change(screen.getByLabelText('To date'), {
    target: { value: '2040-05-10' },
  });
  fireEvent.change(screen.getByLabelText('Min price (₹)'), {
    target: { value: '100.05' },
  });
  fireEvent.change(screen.getByLabelText('Max price (₹)'), {
    target: { value: '500' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));

  await waitFor(() =>
    expect(adapter.mock.calls.at(-1)?.[0]).toMatchObject({
      url: '/events/search',
      params: {
        name: 'Jazz',
        venue: 'City',
        category: 'Music',
        from: new Date('2040-05-01T00:00:00').toISOString(),
        to: new Date('2040-05-10T23:59:59.999').toISOString(),
        minPriceMinor: 10005,
        maxPriceMinor: 50000,
      },
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  await waitFor(() =>
    expect(adapter.mock.calls.at(-1)?.[0].url).toBe('/events'),
  );
  expect(screen.getByLabelText('Event name')).toHaveValue('');
});

test('shows a loading state, a recoverable API error, and an empty state', async () => {
  let finish: (() => void) | undefined;
  adapter.mockImplementationOnce(
    (config: InternalAxiosRequestConfig) =>
      new Promise((resolve, reject) => {
        finish = () => {
          void response(
            config,
            { error: 'Event service unavailable' },
            500,
          ).then(resolve, reject);
        };
      }),
  );
  render(<App />);
  expect(screen.getByRole('status')).toHaveTextContent('Loading events');
  finish?.();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Event service unavailable',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(
    await screen.findByRole('heading', { name: 'No events found' }),
  ).toBeInTheDocument();
});

test('validates reversed price ranges inline without sending search', async () => {
  adapter.mockImplementation((config) =>
    response(config, { events: [eventFixture] }),
  );
  render(<App />);
  await screen.findByText(eventFixture.name);
  fireEvent.change(screen.getByLabelText('Min price (₹)'), {
    target: { value: '900' },
  });
  fireEvent.change(screen.getByLabelText('Max price (₹)'), {
    target: { value: '100' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Minimum price cannot exceed maximum price',
  );
  expect(adapter).toHaveBeenCalledTimes(1);
});
