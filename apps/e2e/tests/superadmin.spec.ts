import { test, expect } from '@playwright/test';

const superadminPortalUrl = process.env.E2E_SUPERADMIN_URL ?? 'http://127.0.0.1:3001';

test.describe('Super Admin Portal unauthenticated entry', () => {
  test('login page renders and does not prefill privileged credentials', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    const response = await page.goto(superadminPortalUrl);
    expect(response, 'Super Admin Portal should return a document response').not.toBeNull();
    expect(response!.status()).toBeLessThan(400);

    await expect(page).toHaveTitle(/Dine-OS Superadmin/i);
    await expect(page.getByRole('heading', { name: /Superadmin/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Authenticate' })).toBeVisible();

    // This is a security acceptance assertion. It should fail while the
    // application ships a prefilled platform-admin email/password.
    const email = page.locator('input[type="email"]');
    const password = page.locator('input[type="password"]');
    await expect(email).toBeVisible();
    await expect(password).toBeVisible();
    await expect(email).toHaveValue('');
    await expect(password).toHaveValue('');

    expect(pageErrors, 'The page should not throw uncaught browser exceptions').toEqual([]);
  });
});
