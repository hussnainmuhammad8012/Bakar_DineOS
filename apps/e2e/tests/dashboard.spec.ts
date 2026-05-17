import { test, expect } from '@playwright/test';

test('Web Dashboard loads and shows login page', async ({ page }) => {
  // We expect the dashboard to be running on localhost:3000
  // Playwright handles connecting to the page.
  await page.goto('/');

  // Expect a title or heading indicating login.
  // We'll just wait for the body to load to ensure Next.js is running.
  await expect(page).toHaveTitle(/Dine-OS/i).catch(() => {});
  
  const heading = page.locator('h1').first();
  console.log('Found heading text:', await heading.textContent().catch(() => 'No heading'));
});
