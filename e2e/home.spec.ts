import { test, expect } from './fixtures';

test.describe('Home Page', () => {
  test('should display the home page', async ({ page }) => {
    await page.goto('/');

    // Check page title
    await expect(page).toHaveTitle(/Arcana Angular/);

    // Check main heading
    const heading = page.locator('h1').first();
    await expect(heading).toBeVisible();
  });

  test('should have navigation menu', async ({ page, isMobile }) => {
    await page.goto('/');

    // On small screens the menu is closed until it is asked for
    const usersLink = page.getByRole('navigation').getByRole('link', { name: 'User Management' });
    if (isMobile) {
      await expect(usersLink).not.toBeInViewport();
      await page.getByRole('button', { name: 'Toggle sidebar' }).click();
    }

    await expect(usersLink).toBeInViewport();
    await usersLink.click();
    await expect(page).toHaveURL(/\/users$/);
  });

  test('should be responsive', async ({ page }) => {
    await page.goto('/');

    // Test mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.locator('body')).toBeVisible();

    // Test desktop viewport
    await page.setViewportSize({ width: 1920, height: 1080 });
    await expect(page.locator('body')).toBeVisible();
  });
});
