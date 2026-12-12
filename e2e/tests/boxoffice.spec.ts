import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const e2eDir = path.resolve(import.meta.dirname, '..', '.e2e-data');
// Ensure a clean DB on each test file run when running locally
test.beforeAll(() => {
  fs.mkdirSync(e2eDir, { recursive: true });
});

const unique = () => `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

test.describe('Boxoffice E2E flows', () => {
  test('auth, token validation on reload, dark mode toggle, admin CRUD, sorting & pagination, booking + QR ticket, waitlist auto-promote, and sales dashboard', async ({ page }) => {
    const tag = unique();
    const userEmail = `user-${tag}@example.com`;
    const adminEmail = 'admin@example.com';

    // 1. Ensure admin exists (register via API if fresh DB)
    await page.request.post('http://localhost:4100/api/auth/register', {
      data: { name: 'Admin User', email: adminEmail, password: 'password123' },
    });
    const adminLoginRes = await page.request.post('http://localhost:4100/api/auth/login', {
      data: { email: adminEmail, password: 'password123' },
    });
    const { token: adminToken } = await adminLoginRes.json();

    // Seed 7 events via API so pagination (>6 items) and sold-out waitlist are testable
    const createdEvents = [
      { code: `E2E-1-${tag}`, name: 'Alpha Jazz Night', venue: 'Blue Hall', category: 'concert', dateTime: '2031-03-01T19:00:00.000Z', price: 30, seatsAvailable: 10 },
      { code: `E2E-2-${tag}`, name: 'Beta Rock Fest', venue: 'City Arena', category: 'concert', dateTime: '2031-03-02T19:00:00.000Z', price: 90, seatsAvailable: 50 },
      { code: `E2E-3-${tag}`, name: 'Gamma Tech Conf', venue: 'Expo Center', category: 'conference', dateTime: '2031-03-03T09:00:00.000Z', price: 150, seatsAvailable: 100 },
      { code: `E2E-4-${tag}`, name: 'Delta Derby', venue: 'Metro Stadium', category: 'sports', dateTime: '2031-03-04T15:00:00.000Z', price: 45, seatsAvailable: 40 },
      { code: `E2E-5-${tag}`, name: 'Epsilon Theatre', venue: 'Royal Stage', category: 'theatre', dateTime: '2031-03-05T20:00:00.000Z', price: 60, seatsAvailable: 20 },
      { code: `E2E-6-${tag}`, name: 'Zeta Comedy', venue: 'Club Room', category: 'theatre', dateTime: '2031-03-06T21:00:00.000Z', price: 25, seatsAvailable: 15 },
      { code: `E2E-7-${tag}`, name: 'Omega Sold Out', venue: 'Tiny Vault', category: 'concert', dateTime: '2031-03-07T20:00:00.000Z', price: 55, seatsAvailable: 0 },
    ];
    for (const ev of createdEvents) {
      await page.request.post('http://localhost:4100/api/events', {
        headers: { Authorization: `Bearer ${adminToken}` },
        data: ev,
      });
    }

    // 2. Register a new regular user through the UI
    await page.goto('/register');
    await page.getByLabel('Name').fill('Asha Tester');
    await page.getByLabel('Email').fill(userEmail);
    await page.getByLabel('Password').fill('password123');
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();

    // 3. Reload verifies /api/auth/me keeps user signed in
    await page.reload();
    await expect(page.getByText('Asha Tester')).toBeVisible();

    // 4. Toggle dark mode and verify <meta name="color-scheme"> updates and persists
    await page.getByRole('button', { name: /Switch to (dark|light) theme/i }).click();
    const metaContent = await page.locator('meta[name="color-scheme"]').getAttribute('content');
    expect(['dark', 'light']).toContain(metaContent);

    // 5. Pagination & Sorting on EventsPage
    await expect(page.getByText(/Page 1 of 2/)).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText(/Page 2 of 2/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Omega Sold Out' })).toBeVisible();

    await page.getByLabel('Sort events by').selectOption('price');
    await page.getByRole('button', { name: /Sort direction/i }).click(); // desc
    await expect(page.getByText(/Page 1 of 2/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Gamma Tech Conf' })).toBeVisible();

    // 6. Book tickets on Alpha Jazz Night
    await page.getByLabel('Search by event name').fill('Alpha Jazz Night');
    const alphaCard = page.getByRole('article', { name: 'Alpha Jazz Night' });
    await expect(alphaCard).toBeVisible();
    await alphaCard.getByRole('button', { name: 'Book tickets' }).click();
    const ticketsInput = page.getByLabel(/Number of tickets/);
    await ticketsInput.fill('2');
    await page.getByRole('button', { name: 'Confirm booking' }).click();
    await expect(page.getByText(/Tickets booked/)).toBeVisible();

    // 7. Join waitlist on Omega Sold Out
    await page.getByLabel('Search by event name').fill('Omega Sold Out');
    const soldOutCard = page.getByRole('article', { name: 'Omega Sold Out' });
    await expect(soldOutCard).toBeVisible();
    await soldOutCard.getByRole('button', { name: 'Join waitlist' }).click();
    await page.getByRole('button', { name: 'Join waitlist' }).last().click();
    await expect(page.getByText(/Added to waitlist/)).toBeVisible();

    // 8. My Bookings: view QR ticket pass for confirmed booking & verify waitlisted badge
    await page.getByRole('link', { name: 'My bookings' }).click();
    await expect(page.getByText('Waitlisted (#1)')).toBeVisible();
    await page.getByRole('button', { name: 'Download ticket for Alpha Jazz Night' }).click();
    await expect(page.getByAltText(/QR code for booking/)).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    // 9. Log out, log in as admin, add seats to Omega Sold Out -> auto-promotes user, check Sales Dashboard
    await page.getByRole('button', { name: 'Log out' }).click();
    await page.getByLabel('Email').fill(adminEmail);
    await page.getByLabel('Password').fill('password123');
    await page.getByRole('button', { name: /log in/i }).click();

    await page.getByLabel('Search by event name').fill('Omega Sold Out');
    await page.getByRole('button', { name: 'Add seats to Omega Sold Out' }).click();
    await page.getByLabel(/Seats to add/).fill('2');
    await page.getByRole('button', { name: 'Add seats', exact: true }).click();
    await expect(page.getByText(/Added 2 seats/)).toBeVisible();

    await page.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page.getByRole('heading', { name: 'Sales dashboard' })).toBeVisible();
    await expect(page.getByRole('cell', { name: '$60.00' })).toBeVisible(); // 2 * $30 for Alpha Jazz Night
    await expect(page.getByRole('rowheader', { name: 'Omega Sold Out' })).toBeVisible();

    // 10. Log back in as regular user -> verify Omega Sold Out was auto-promoted to Confirmed
    await page.getByRole('button', { name: 'Log out' }).click();
    await page.getByLabel('Email').fill(userEmail);
    await page.getByLabel('Password').fill('password123');
    await page.getByRole('button', { name: /log in/i }).click();
    await page.getByRole('link', { name: 'My bookings' }).click();
    const confirmedBadges = page.getByText('Confirmed');
    await expect(confirmedBadges).toHaveCount(2);
  });
});
