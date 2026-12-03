import { test, expect, type Page } from '@playwright/test';

const BUSINESS_URL = process.env.E2E_BUSINESS_URL || 'http://localhost:3000';
const SUPERADMIN_URL = process.env.E2E_SUPERADMIN_URL || 'http://localhost:3001';
const BUSINESS_EMAIL = process.env.E2E_BUSINESS_EMAIL;
const BUSINESS_PASSWORD = process.env.E2E_BUSINESS_PASSWORD;
const SUPERADMIN_EMAIL = process.env.E2E_SUPERADMIN_EMAIL;
const SUPERADMIN_PASSWORD = process.env.E2E_SUPERADMIN_PASSWORD;

async function loginBusiness(page: Page) {
  await page.goto(`${BUSINESS_URL}/login`);
  await page.locator('input[type="email"]').fill(BUSINESS_EMAIL!);
  await page.locator('input[type="password"]').fill(BUSINESS_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/home(?:\?|$)/, { timeout: 20_000 });
}

async function loginSuperAdmin(page: Page) {
  await page.goto(SUPERADMIN_URL);
  await page.getByPlaceholder('Enter your administrator email').fill(SUPERADMIN_EMAIL!);
  await page.locator('input[type="password"]').fill(SUPERADMIN_PASSWORD!);
  await page.getByRole('button', { name: /authenticate/i }).click();
  await expect(page).toHaveURL(/\/dashboard(?:\/|$)/, { timeout: 20_000 });
}

function captureServerErrors(page: Page) {
  const failures: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 500) failures.push(`${response.status()} ${response.url()}`);
  });
  return failures;
}

test.describe('Authenticated Business Portal workflows', () => {
  test.skip(!BUSINESS_EMAIL || !BUSINESS_PASSWORD, 'Set E2E_BUSINESS_EMAIL and E2E_BUSINESS_PASSWORD to run authenticated business tests.');

  test('core business modules render and load without server errors', async ({ page }) => {
    const serverErrors = captureServerErrors(page);
    await loginBusiness(page);

    const routes = [
      ['/home', /dashboard|overview|home/i],
      ['/brands', /brands/i],
      ['/outlets', /outlets/i],
      ['/menu', /all items|categories/i],
      ['/recipes', /recipes\s*&\s*bom/i],
      ['/inventory', /inventory management/i],
      ['/inventory/branches', /branch assignment/i],
      ['/inventory/purchase-orders', /purchase orders/i],
      ['/inventory/vendors', /vendor directory/i],
      ['/inventory/movements', /stock ledger|movements/i],
      ['/inventory/stock-take', /stock take/i],
      ['/inventory/waste', /waste|damage/i],
      ['/orders', /orders/i],
      ['/reports', /reports/i],
      ['/finance', /finance/i],
      ['/approvals', /approvals/i],
      ['/audit', /audit/i],
      ['/eod', /end of day|eod/i],
      ['/users', /users|team/i],
      ['/settings', /settings/i],
    ] as const;

    for (const [route, heading] of routes) {
      await test.step(`Open ${route}`, async () => {
        await page.goto(`${BUSINESS_URL}${route}`);
        await expect(page).toHaveURL(new RegExp(route.replace('/', '\\/')));
        await expect(page.locator('h1, h2').filter({ hasText: heading }).first()).toBeVisible({ timeout: 12_000 });
      });
    }

    expect(serverErrors, 'Business Portal returned server errors while loading modules').toEqual([]);
  });

  test('create synthetic brand, menu category, menu item, raw material and linked recipe', async ({ page }) => {
    const serverErrors = captureServerErrors(page);
    const suffix = `e2e-${Date.now()}`;
    const brandName = `Portfolio Test Brand ${suffix}`;
    const categoryName = `Test Category ${suffix}`;
    const menuItemName = `Test Burger ${suffix}`;
    const rawMaterialName = `Test Chicken ${suffix}`;
    const recipeName = `Test Burger Recipe ${suffix}`;

    await loginBusiness(page);

    // Brand creation
    await page.goto(`${BUSINESS_URL}/brands`);
    await page.getByRole('button', { name: /add brand/i }).click();
    await page.getByPlaceholder('e.g. Bakar').fill(brandName);
    await page.getByPlaceholder('e.g. bakar').fill(suffix);
    await page.getByRole('button', { name: 'Create brand' }).click();
    await expect(page.getByText(brandName)).toBeVisible({ timeout: 15_000 });

    // Menu category and item creation
    await page.goto(`${BUSINESS_URL}/menu`);
    const categoryButton = page.locator('div.w-52 button').first();
    await categoryButton.click();
    await page.locator('input[name="categoryName"]').fill(categoryName);
    await page.getByRole('button', { name: 'Create Category' }).click();
    await expect(page.getByRole('button', { name: categoryName })).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: /add item/i }).click();
    await page.getByPlaceholder('e.g. Zinger Burger').fill(menuItemName);
    await page.locator('input[type="number"]').last().fill('750');
    await page.getByRole('button', { name: 'Create Item' }).click();
    await expect(page.getByText(menuItemName)).toBeVisible({ timeout: 15_000 });

    // Raw material catalogue entry
    await page.goto(`${BUSINESS_URL}/inventory`);
    await page.getByRole('button', { name: /add raw material/i }).click();
    await expect(page.getByText('Add New Inventory Item')).toBeVisible();
    await page.getByPlaceholder('Chicken Boneless').fill(rawMaterialName);
    await page.getByPlaceholder('RAW-001').fill(`SKU-${suffix}`);
    await page.getByRole('button', { name: 'Add Item' }).click();
    await expect(page.getByText(rawMaterialName)).toBeVisible({ timeout: 15_000 });

    // Assign the raw material to a real test branch with opening stock.
    await page.goto(`${BUSINESS_URL}/inventory/branches`);
    const branchChoices = page.locator('div.flex.flex-wrap.gap-3.justify-center button');
    await expect(branchChoices.first(), 'A branch must exist for stock assignment').toBeVisible({ timeout: 12_000 });
    await branchChoices.first().click();
    const assignmentSelect = page.locator('select').first();
    await assignmentSelect.selectOption({ label: `${rawMaterialName} (SKU-${suffix}) · kg` });
    await page.locator('input[placeholder="0"]').fill('100');
    await page.locator('input[placeholder="0.00"]').fill('500');
    await page.getByRole('button', { name: /assign to/i }).click();
    await expect(page.getByText('Item assigned successfully!')).toBeVisible({ timeout: 15_000 });

    // Receive another batch at a different cost and verify weighted-average costing.
    await page.goto(`${BUSINESS_URL}/inventory`);
    const receiveRow = page.locator('tr').filter({ hasText: rawMaterialName });
    await expect(receiveRow).toBeVisible({ timeout: 15_000 });
    await receiveRow.getByRole('button', { name: /receive/i }).click();
    await expect(page.getByText('Receive Stock')).toBeVisible();
    await page.locator('input[type="number"]').first().fill('50');
    await page.locator('input[type="number"]').nth(1).fill('600');
    await page.getByRole('button', { name: 'Confirm Receipt' }).click();
    await expect(receiveRow).toContainText(/533\.3/, { timeout: 15_000 });

    // Recipe linking menu item to the raw material
    await page.goto(`${BUSINESS_URL}/recipes`);
    await page.getByRole('button', { name: /new recipe/i }).click();
    await page.getByPlaceholder('e.g. Spicy Zinger Burger Recipe').fill(recipeName);
    const recipeForm = page.locator('form').filter({ has: page.getByPlaceholder('e.g. Spicy Zinger Burger Recipe') });
    await recipeForm.locator('select').nth(0).selectOption({ label: menuItemName });
    await recipeForm.locator('select').nth(1).selectOption({ label: `${rawMaterialName} (kg)` });
    await recipeForm.locator('input[placeholder="0.00"]').fill('0.15');
    await recipeForm.getByRole('button', { name: 'Create Recipe' }).click();
    await expect(page.getByText(recipeName)).toBeVisible({ timeout: 15_000 });

    expect(serverErrors, 'Business workflow returned server errors').toEqual([]);
  });
});

test.describe('Authenticated Super Admin Portal workflows', () => {
  test.skip(!SUPERADMIN_EMAIL || !SUPERADMIN_PASSWORD, 'Set E2E_SUPERADMIN_EMAIL and E2E_SUPERADMIN_PASSWORD to run authenticated Super Admin tests.');

  test('platform administration modules render', async ({ page }) => {
    const serverErrors = captureServerErrors(page);
    await loginSuperAdmin(page);

    // Source review has identified that current Super Admin login marks the
    // token as TOTP-verified without requiring a second-factor challenge.
    test.info().annotations.push({
      type: 'security limitation',
      description: 'This test exercises the existing test environment only. Super Admin MFA is not verified and remains a release blocker.',
    });

    const routes = [
      ['/dashboard', /overview|dashboard/i],
      ['/dashboard/clients', /clients/i],
      ['/dashboard/fleet', /fleet/i],
      ['/dashboard/tickets', /tickets|support/i],
      ['/dashboard/invoices', /invoices|billing/i],
      ['/dashboard/plans', /plans/i],
      ['/dashboard/licenses', /licenses/i],
      ['/dashboard/versions', /versions|app versions/i],
      ['/dashboard/audit', /audit/i],
      ['/dashboard/health', /health|system/i],
    ] as const;

    for (const [route, heading] of routes) {
      await test.step(`Open ${route}`, async () => {
        await page.goto(`${SUPERADMIN_URL}${route}`);
        await expect(page).toHaveURL(new RegExp(route.replace('/', '\\/')));
        await expect(page.locator('h1, h2').filter({ hasText: heading }).first()).toBeVisible({ timeout: 12_000 });
      });
    }

    expect(serverErrors, 'Super Admin Portal returned server errors while loading modules').toEqual([]);
  });
});
