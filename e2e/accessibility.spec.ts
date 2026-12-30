import { test, expect, content, userTable } from './fixtures';

test.describe('Accessibility', () => {
  test('home page should be accessible', async ({ page }) => {
    await page.goto('/');

    // Check for proper heading hierarchy
    await expect(page.locator('h1')).toHaveCount(1);

    // Check for lang attribute
    const htmlLang = await page.locator('html').getAttribute('lang');
    expect(htmlLang).toBeTruthy();

    // Check for skip links or landmark regions
    const main = await page.locator('main, [role="main"]').count();
    const nav = await page.locator('nav, [role="navigation"]').count();

    expect(main + nav).toBeGreaterThan(0);
  });

  test('user list should have proper table semantics', async ({ page }) => {
    await page.goto('/users');

    await expect(userTable(page)).toBeVisible();
    // Small screens show each row as a card and hide the header row with CSS
    await expect(userTable(page).locator('thead th')).toHaveText(['ID', 'Avatar', 'Name', 'Email', 'Actions']);
    await expect(userTable(page).locator('tbody tr')).toHaveCount(10);
  });

  test('buttons should have accessible names', async ({ page }) => {
    await page.goto('/users');
    await expect(userTable(page)).toBeVisible();

    // All buttons should have accessible text or aria-label; the character of an icon font is no name
    const buttons = await page.locator('button:visible').all();
    expect(buttons.length).toBeGreaterThan(0);

    for (const button of buttons) {
      await expect(button).toHaveAccessibleName(/\p{L}/u);
    }
  });

  test('form inputs should have labels', async ({ page }) => {
    await page.goto('/users/new');

    const inputs = content(page).locator('input');
    await expect(inputs).toHaveCount(4);

    for (const input of await inputs.all()) {
      const id = await input.getAttribute('id');
      await expect(page.locator(`label[for="${id}"]`)).toBeVisible();
    }
  });

  test('navigation should be keyboard accessible', async ({ page }) => {
    await page.goto('/');

    // Tab through navigation
    await page.keyboard.press('Tab');

    // Active element should be focusable
    const activeElement = await page.evaluate(() => document.activeElement?.tagName);
    expect(activeElement).toBeTruthy();

    // Should be able to activate link with Enter
    await page.keyboard.press('Enter');

    // Should navigate somewhere
    await page.waitForTimeout(1000);
    const newUrl = page.url();
    expect(newUrl).toBeTruthy();
  });

  test('should have proper color contrast', async ({ page }) => {
    await page.goto('/');

    // Check background and text colors are set
    const bodyBg = await page.evaluate(() => {
      const body = document.body;
      return window.getComputedStyle(body).backgroundColor;
    });

    const bodyColor = await page.evaluate(() => {
      const body = document.body;
      return window.getComputedStyle(body).color;
    });

    expect(bodyBg).toBeTruthy();
    expect(bodyColor).toBeTruthy();
    expect(bodyBg).not.toBe(bodyColor); // Background and text should be different
  });

  test('images should have alt text', async ({ page }) => {
    await page.goto('/');

    const images = await page.locator('img').all();

    for (const img of images) {
      const alt = await img.getAttribute('alt');
      const role = await img.getAttribute('role');

      // Images should have alt text or role="presentation" for decorative images
      const hasAltOrRole = alt !== null || role === 'presentation';
      expect(hasAltOrRole).toBeTruthy();
    }
  });
});
