import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { App } from '../../src/app';
import { eventFixture } from '../support/events';
import { adapter, resetHttp, response, seedSession } from '../support/http';

beforeEach(() => {
  resetHttp('/admin');
  seedSession('admin');
});

function change(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test('creates an event with local date conversion and exact INR-to-paise input', async () => {
  adapter.mockImplementation((config) => response(config, { events: [] }));
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Create event' }));
  change('Event code', 'CREATE-01');
  change('Event name', 'Gallery evening');
  change('Venue', 'Gallery');
  change('Category', 'Arts');
  change('Starts at (local time)', '2040-05-05T16:00');
  change('Ticket price (₹)', '12.05');
  change('Available seats', '7');
  fireEvent.click(screen.getByRole('button', { name: 'Save event' }));
  expect(await screen.findByText('Event created.')).toBeInTheDocument();
  const request = adapter.mock.calls.find(
    ([config]) => config.method === 'post',
  )?.[0];
  expect(request?.url).toBe('/events');
  expect(JSON.parse(request?.data)).toMatchObject({
    code: 'CREATE-01',
    name: 'Gallery evening',
    venue: 'Gallery',
    category: 'Arts',
    startsAt: new Date('2040-05-05T16:00').toISOString(),
    ticketPriceMinor: 1205,
    availableSeats: 7,
  });
});

test('edits details without sending inventory and keeps a duplicate-code error visible', async () => {
  let edited = false;
  adapter.mockImplementation((config) => {
    if (config.method !== 'put')
      return response(config, { events: [eventFixture] });
    if (!edited) {
      edited = true;
      return response(config, { error: 'Event code is already used' }, 409);
    }
    return response(config, {
      event: { ...eventFixture, name: 'New jazz name' },
    });
  });
  render(<App />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Edit Late Night Jazz' }),
  );
  expect(screen.queryByLabelText('Available seats')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Ticket price (₹)')).toHaveValue('499.50');
  change('Event name', 'New jazz name');
  fireEvent.click(screen.getByRole('button', { name: 'Save event' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Event code is already used',
  );
  expect(screen.getByLabelText('Event name')).toHaveValue('New jazz name');
  const payload = JSON.parse(
    adapter.mock.calls.find(([config]) => config.method === 'put')?.[0].data,
  );
  expect(payload).not.toHaveProperty('availableSeats');
  expect(payload.startsAt).toBe(eventFixture.startsAt);
  fireEvent.click(screen.getByRole('button', { name: 'Save event' }));
  expect(await screen.findByText('Event updated.')).toBeInTheDocument();
});

test('validates positive whole seat additions and refreshes inventory', async () => {
  let availableSeats = 5;
  adapter.mockImplementation((config) => {
    if (config.method === 'post') {
      availableSeats = 8;
      return response(config, { event: { ...eventFixture, availableSeats } });
    }
    return response(config, { events: [{ ...eventFixture, availableSeats }] });
  });
  render(<App />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Add seats to Late Night Jazz' }),
  );
  change('Seats to add', '0');
  fireEvent.click(
    screen.getByRole('button', { name: 'Add seats', exact: true }),
  );
  expect(screen.getByLabelText('Seats to add')).toHaveAccessibleDescription(
    'Enter a positive whole number.',
  );
  change('Seats to add', '3');
  fireEvent.click(
    screen.getByRole('button', { name: 'Add seats', exact: true }),
  );
  expect(await screen.findByText('Seats added.')).toBeInTheDocument();
  expect(await screen.findByText('8 seats available')).toBeInTheDocument();
  expect(
    adapter.mock.calls.find(([config]) => config.method === 'post')?.[0],
  ).toMatchObject({
    url: '/events/event-1/add-seats',
    data: '{"seats":3}',
  });
});

test('requires delete confirmation, reports a history conflict, and clears the row after success', async () => {
  let attempts = 0;
  adapter.mockImplementation((config) => {
    if (config.method !== 'delete')
      return response(config, { events: attempts < 2 ? [eventFixture] : [] });
    attempts += 1;
    return attempts === 1
      ? response(config, { error: 'Event has booking history' }, 409)
      : response(config, '', 204);
  });
  render(<App />);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Delete Late Night Jazz' }),
  );
  expect(attempts).toBe(0);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Event has booking history',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
  expect(await screen.findByText('Event deleted.')).toBeInTheDocument();
  expect(
    await screen.findByRole('heading', { name: 'No upcoming events' }),
  ).toBeInTheDocument();
});
