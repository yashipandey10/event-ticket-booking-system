import { expect, test } from '@playwright/test';
import { operator, visitor } from './fixtures.mjs';
/* global document, innerWidth */
async function fillCredentials(page, account) {
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
}

async function login(page, account) {
  await page.goto('/login');
  await fillCredentials(page, account);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(
    page.getByRole('link', { name: 'Discover', exact: true }),
  ).toBeVisible();
}

test('serves the branded favicon declared by the document', async ({
  page,
}) => {
  await page.goto('/login');
  const icon = page.locator('link[rel="icon"]');
  await expect(icon).toHaveAttribute('href', '/eventora.svg');
  const response = await page.request.get('/eventora.svg');
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/svg+xml');
});

test('customer registers, finds an event, books and cancels with live inventory', async ({
  page,
}) => {
  const exceptions = [];
  page.on('pageerror', (error) => exceptions.push(error.message));
  await page.goto('/bookings');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.getByRole('link', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/register$/);
  await expect(
    page.getByRole('heading', { name: 'Create account' }),
  ).toBeVisible();

  await fillCredentials(page, visitor);

  await expect(page.getByLabel('Email address')).toHaveValue(visitor.email);
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue(
    visitor.password,
  );

  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(
    page.getByText('Account created. You can now sign in.'),
  ).toBeVisible();
  await fillCredentials(page, visitor);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(
    page.getByRole('heading', { name: 'No bookings yet' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'My bookings' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Discover', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Book Future of the Web' }),
  ).toBeDisabled();
  await page.getByLabel('Event name').fill('Jazz');
  await page.getByLabel('Venue').fill('City');
  await page.getByLabel('Category').selectOption('Music');
  await page.getByLabel('Max price (₹)').fill('500');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByRole('button', { name: 'Book Late Night Jazz' }).click();
  await page.getByLabel('Ticket quantity').fill('2');
  await expect(page.getByLabel('Total price')).toHaveText('₹999.00');
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.getByText(/Booking confirmed.*₹999\.00/)).toBeVisible();
  const jazz = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Late Night Jazz' }) });
  await expect(jazz.getByText('6 seats left')).toBeVisible();

  await page.getByRole('link', { name: 'My bookings', exact: true }).click();
  await expect(page.getByText('₹999.00')).toBeVisible();
  await page
    .getByRole('button', { name: 'Cancel booking for Late Night Jazz' })
    .click();
  await page.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(page.getByText('Booking cancelled.')).toBeVisible();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Discover', exact: true }).click();
  await expect(jazz.getByText('8 seats left')).toBeVisible();
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 850 });
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    expect(fits).toBe(true);
    await expect(
      page.getByRole('link', { name: 'My bookings', exact: true }),
    ).toBeVisible();
  }
  expect(exceptions).toEqual([]);
});

test('administrator creates, edits, adds seats and confirms deletion', async ({
  page,
}) => {
  await login(page, operator);
  await page.getByRole('link', { name: 'Admin' }).click();
  await page.getByRole('button', { name: 'Create event' }).click();
  await page.getByLabel('Event code').fill('POSTER-01');
  await page.getByLabel('Event name').fill('Poster Lab');
  await page.getByLabel('Venue').fill('Design Hall');
  await page.getByLabel('Category').fill('Arts');
  const future = new Date(Date.now() + 9 * 86400000 + 330 * 60000)
    .toISOString()
    .slice(0, 16);
  await page.getByLabel('Starts at (local time)').fill(future);
  await page.getByLabel('Ticket price (₹)').fill('12.05');
  await page.getByLabel('Available seats').fill('8');
  await page.getByRole('button', { name: 'Save event' }).click();
  await expect(page.getByText('Event created.')).toBeVisible();
  await page.getByRole('button', { name: 'Edit Poster Lab' }).click();
  await expect(page.getByLabel('Ticket price (₹)')).toHaveValue('12.05');
  await expect(page.getByLabel('Available seats')).toHaveCount(0);
  await page.getByLabel('Event name').fill('Poster Lab Extended');
  await page.getByRole('button', { name: 'Save event' }).click();
  await expect(page.getByText('Event updated.')).toBeVisible();
  await page
    .getByRole('button', { name: 'Add seats to Poster Lab Extended' })
    .click();
  await page.getByLabel('Seats to add').fill('3');
  await page.getByRole('button', { name: 'Add seats', exact: true }).click();
  await expect(page.getByText('11 seats available')).toBeVisible();
  await page
    .getByRole('button', { name: 'Delete Poster Lab Extended' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Delete Poster Lab Extended' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByText('Event deleted.')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Poster Lab Extended' }),
  ).toHaveCount(0);
});
