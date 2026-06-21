import { test, expect } from '@playwright/test';

test('should login with master account and navigate to lobby', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#usernameOrEmail')).toBeVisible({ timeout: 15_000 });

  await page.fill('#usernameOrEmail', 'e2e@codemon.local');
  await page.fill('#loginPassword', 'master1234');
  await page.click('button.submit-btn[type="submit"]');

  await page.waitForURL('**/launcher/**', { timeout: 15_000 });
  await expect(page).toHaveURL(/\/launcher\//);

  await page.goto('/launcher/play');
  await page.waitForLoadState('networkidle');

  const modeCards = page.locator('.mode-card');
  await expect(modeCards.first()).toBeVisible({ timeout: 10_000 });
  expect(await modeCards.count()).toBeGreaterThanOrEqual(2);
});
