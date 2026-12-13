import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { App } from '../../src/app';
import { eventFixture } from '../support/events';
import { adapter, resetHttp, response, seedSession } from '../support/http';

beforeEach(() => {
  resetHttp();
  seedSession();
});

async function openBooking() {
  render(<App />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Book Late Night Jazz' }),
  );
  return screen.getByRole('spinbutton', { name: 'Ticket quantity' });
}

test('previews exact INR, validates whole quantities, and submits only once while pending', async () => {
  let finish: (() => void) | undefined;
  let availableSeats = 5;
  adapter.mockImplementation((config) => {
    if (config.url === '/events')
      return response(config, {
        events: [{ ...eventFixture, availableSeats }],
      });
    return new Promise((resolve, reject) => {
      finish = () => {
        availableSeats = 2;
        void response(
          config,
          { booking: { id: 'booking-1', tickets: 3, totalPriceMinor: 149850 } },
          201,
        ).then(resolve, reject);
      };
    });
  });
  const quantity = await openBooking();
  fireEvent.change(quantity, { target: { value: '1.5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
  expect(quantity).toHaveAccessibleDescription(
    'Enter a whole number from 1 to 5.',
  );
  expect(adapter).toHaveBeenCalledTimes(1);
  fireEvent.change(quantity, { target: { value: '3' } });
  expect(screen.getByLabelText('Total price')).toHaveTextContent('₹1,498.50');
  fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
  const pending = screen.getByRole('button', { name: 'Booking…' });
  expect(pending).toBeDisabled();
  fireEvent.click(pending);
  expect(
    adapter.mock.calls.filter(([config]) => config.method === 'post'),
  ).toHaveLength(1);
  expect(adapter.mock.calls.at(-1)?.[0]).toMatchObject({
    url: '/events/event-1/book',
    data: '{"tickets":3}',
  });
  finish?.();
  expect(
    await screen.findByText(/Booking confirmed.*₹1,498.50/),
  ).toBeInTheDocument();
  expect(await screen.findByText('2 seats left')).toBeInTheDocument();
});

test('keeps booking open and refreshes seats after an authoritative capacity conflict', async () => {
  let availableSeats = 5;
  adapter.mockImplementation((config) => {
    if (config.method === 'post') {
      availableSeats = 1;
      return response(config, { error: 'Not enough seats available' }, 409);
    }
    return response(config, { events: [{ ...eventFixture, availableSeats }] });
  });
  const quantity = await openBooking();
  fireEvent.change(quantity, { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Not enough seats available',
  );
  await waitFor(() => expect(quantity).toHaveAttribute('max', '1'));
  expect(quantity).toHaveValue(2);
});

test('disables booking for sold-out and started events from a stale catalog', async () => {
  adapter.mockImplementation((config) =>
    response(config, {
      events: [
        { ...eventFixture, name: 'Sold-out show', availableSeats: 0 },
        {
          ...eventFixture,
          id: 'started',
          name: 'Started show',
          startsAt: '2000-05-03T12:00:00Z',
        },
      ],
    }),
  );
  render(<App />);
  expect(
    await screen.findByRole('button', { name: 'Book Sold-out show' }),
  ).toBeDisabled();
  expect(
    screen.getByRole('button', { name: 'Book Started show' }),
  ).toBeDisabled();
  expect(screen.getByText('Event started')).toBeInTheDocument();
});
