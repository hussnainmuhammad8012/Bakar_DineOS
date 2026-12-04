import { test, expect } from '@playwright/test';

const apiUrl = process.env.E2E_API_URL ?? 'http://127.0.0.1:4000';

test('Main API health reports database and Redis as healthy', async ({ request }) => {
  const response = await request.get(`${apiUrl}/health`);
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.status).toBe('ok');
  expect(body.checks?.db).toBe('ok');
  expect(body.checks?.redis).toBe('ok');
});
