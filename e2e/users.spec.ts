import { test, expect, content, userTable, TOTAL_USERS } from './fixtures';

test.describe('User Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Navigate to users page with the quick link, which every screen size shows
    await content(page).getByRole('link', { name: 'User Management' }).click();
    await expect(page).toHaveURL(/\/users$/);
  });

  test('should load user list page', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: 'User Management' })).toBeVisible();

    await expect(userTable(page)).toBeVisible();
    await expect(userTable(page).locator('tbody tr')).toHaveCount(10);
    await expect(userTable(page).locator('tbody tr').first()).toContainText('Firsta Tester');
  });

  test('should display pagination controls', async ({ page }) => {
    await expect(userTable(page)).toBeVisible();

    await expect(page.locator('ngb-pagination')).toBeVisible();
    await expect(page.getByText(`Showing 1 to 10 of ${TOTAL_USERS} users`)).toBeVisible();
  });

  test('should navigate through pages', async ({ page }) => {
    await expect(userTable(page)).toBeVisible();

    await page.locator('ngb-pagination').getByLabel('Next').click();

    // The app keeps the page number in the view, not in the address
    await expect(page.getByText(`Showing 11 to ${TOTAL_USERS} of ${TOTAL_USERS} users`)).toBeVisible();
    await expect(page.locator('ngb-pagination .page-item.active')).toContainText('2');
    await expect(userTable(page).locator('tbody tr')).toHaveCount(TOTAL_USERS - 10);
    await expect(userTable(page).locator('tbody tr').first()).toContainText('Firstk Tester');
  });

  test('should open user detail page', async ({ page }) => {
    await userTable(page).getByRole('button', { name: 'View Details' }).first().click();

    await expect(page).toHaveURL(/\/users\/1$/);
    await expect(page.getByRole('heading', { level: 1, name: 'User Details' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Firsta Tester' })).toBeVisible();
  });

  test('should handle loading state', async ({ page }) => {
    // Hold the answer back until the loading message has been seen
    let release = (): void => undefined;
    const held = new Promise<void>(resolve => (release = resolve));
    await page.route('**/api/users**', async route => {
      await held;
      await route.fallback();
    });
    await page.goto('/users');

    await expect(content(page).getByRole('status')).toBeVisible();
    await expect(userTable(page)).toBeHidden();

    release();
    await expect(userTable(page)).toBeVisible();
    await expect(content(page).getByRole('status')).toBeHidden();
  });

  test('should handle empty state gracefully', async ({ page }) => {
    await page.route('**/api/users**', route =>
      route.fulfill({ json: { page: 1, per_page: 10, total: 0, total_pages: 0, data: [] } })
    );
    await page.goto('/users');

    await expect(content(page).getByRole('heading', { name: 'No users found' })).toBeVisible();
    await expect(userTable(page)).toBeHidden();
  });
});
