import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { App } from '../../src/app';
import { eventFixture } from '../support/events';
import { adapter, resetHttp, response, seedSession } from '../support/http';

const record = {
  id: 'booking-1',
  userId: 'customer-1',
  eventId: eventFixture.id,
  event: eventFixture,
  tickets: 2,
  unitPriceMinor: 20005,
  totalPriceMinor: 40010,
  bookedAt: '2039-11-01T14:00:00Z',
  status: 'confirmed',
};

beforeEach(() => {
  resetHttp('/bookings');
  seedSession();
});

test('shows historical prices and only permits cancellation of eligible confirmed bookings', async () => {
  adapter.mockImplementation((config) =>
    response(config, {
      bookings: [
        record,
        {
          ...record,
          id: 'cancelled',
          status: 'cancelled',
          event: { ...eventFixture, name: 'Previous reservation' },
        },
        {
          ...record,
          id: 'started',
          event: {
            ...eventFixture,
            name: 'Started show',
            startsAt: '2000-01-01T00:00:00Z',
          },
        },
      ],
    }),
  );
  render(<App />);
  expect(
    await screen.findByRole('heading', { name: eventFixture.name }),
  ).toBeInTheDocument();
  expect(screen.getAllByText('₹400.10')).toHaveLength(3);
  expect(screen.getByText('Cancelled')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Cancel booking for Late Night Jazz' }),
  ).toBeEnabled();
  expect(
    screen.queryByRole('button', {
      name: 'Cancel booking for Previous reservation',
    }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Cancel booking for Started show' }),
  ).not.toBeInTheDocument();
});

test('confirms cancellation, refreshes history, and removes the action when cancelled', async () => {
  const cancelled = {
    ...record,
    status: 'cancelled',
    cancelledAt: '2039-11-02T14:00:00Z',
  };
  let current = record;
  adapter.mockImplementation((config) => {
    if (config.method === 'post') {
      current = { ...cancelled, event: { ...eventFixture, availableSeats: 7 } };
      return response(config, { booking: cancelled });
    }
    return response(config, { bookings: [current] });
  });
  render(<App />);
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Cancel booking for Late Night Jazz',
    }),
  );
  expect(adapter).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
  expect(await screen.findByText('Booking cancelled.')).toBeInTheDocument();
  expect(await screen.findByText('Cancelled')).toBeInTheDocument();
  expect(
    screen.queryByRole('button', {
      name: 'Cancel booking for Late Night Jazz',
    }),
  ).not.toBeInTheDocument();
  await waitFor(() =>
    expect(adapter.mock.calls.map(([config]) => config.url)).toEqual([
      '/bookings/me',
      '/bookings/booking-1/cancel',
      '/bookings/me',
    ]),
  );
});

test('keeps a failed confirmation visible with the server error', async () => {
  adapter.mockImplementation((config) =>
    config.method === 'post'
      ? response(config, { error: 'Event has already started' }, 409)
      : response(config, { bookings: [record] }),
  );
  render(<App />);
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Cancel booking for Late Night Jazz',
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Event has already started',
  );
  expect(
    screen.getByRole('region', { name: 'Cancel booking for Late Night Jazz' }),
  ).toBeInTheDocument();
});
