import { test, expect } from '@playwright/test';

const businessPortalUrl = process.env.E2E_BUSINESS_URL ?? 'http://127.0.0.1:3000';

test.describe('Business Portal unauthenticated entry', () => {
  test('login page renders with usable credentials fields', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    const response = await page.goto(`${businessPortalUrl}/login`);
    expect(response, 'Business Portal should return a document response').not.toBeNull();
    expect(response!.status()).toBeLessThan(400);

    await expect(page).toHaveTitle(/Dine-OS Dashboard/i);
    await expect(page.getByRole('heading', { name: 'Dine-OS Portal' })).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    expect(pageErrors, 'The page should not throw uncaught browser exceptions').toEqual([]);
  });

  test('client-side validation rejects malformed email and short password', async ({ page }) => {
    await page.goto(`${businessPortalUrl}/login`);

    await page.locator('input[type="email"]').fill('not-an-email');
    await page.locator('input[type="password"]').fill('123');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByText('Valid email required')).toBeVisible();
    await expect(page.getByText('Minimum 6 characters')).toBeVisible();
  });
});
