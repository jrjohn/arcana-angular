import { test, expect, content, userTable } from './fixtures';

test.describe('User Form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/users');
    await expect(userTable(page)).toBeVisible();
    await content(page).getByRole('button', { name: 'Create New User' }).click();
    await expect(page).toHaveURL(/\/users\/new$/);
  });

  test('should open create user form', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: 'Create User' })).toBeVisible();

    await expect(page.getByLabel('First Name')).toBeVisible();
    await expect(page.getByLabel('Last Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
  });

  test('should validate required fields', async ({ page }) => {
    const submitButton = content(page).getByRole('button', { name: 'Create User' });

    // An empty form can't be submitted
    await expect(submitButton).toBeDisabled();

    // A field that was filled in and emptied again says what is missing
    for (const [label, message] of [
      ['First Name', 'First name is required'],
      ['Last Name', 'Last name is required'],
      ['Email', 'Email is required'],
    ]) {
      await page.getByLabel(label).fill('x');
      await page.getByLabel(label).fill('');
      await expect(page.getByText(message, { exact: true })).toBeVisible();
    }
    await expect(submitButton).toBeDisabled();
  });

  test('should fill and submit form', async ({ page }) => {
    await page.getByLabel('First Name').fill('John');
    await page.getByLabel('Last Name').fill('Doe');
    await page.getByLabel('Email').fill('john.doe@example.com');

    const saved = page.waitForRequest(request => request.method() === 'POST');
    await content(page).getByRole('button', { name: 'Create User' }).click();

    expect((await saved).postDataJSON()).toMatchObject({
      first_name: 'John',
      last_name: 'Doe',
      email: 'john.doe@example.com',
    });

    // Back on the list, without an error
    await expect(page).toHaveURL(/\/users$/);
    await expect(userTable(page)).toBeVisible();
    await expect(page.locator('.alert-danger')).toHaveCount(0);
  });

  test('should validate email format', async ({ page }) => {
    await page.getByLabel('First Name').fill('John');
    await page.getByLabel('Last Name').fill('Doe');
    await page.getByLabel('Email').fill('invalid-email');

    await expect(page.getByText('Please enter a valid email address')).toBeVisible();
    await expect(content(page).getByRole('button', { name: 'Create User' })).toBeDisabled();

    // Correcting it removes the message and allows saving
    await page.getByLabel('Email').fill('john.doe@example.com');
    await expect(page.getByText('Please enter a valid email address')).toBeHidden();
    await expect(content(page).getByRole('button', { name: 'Create User' })).toBeEnabled();
  });

  test('should cancel form', async ({ page }) => {
    await page.getByLabel('First Name').fill('John');

    await content(page).getByRole('button', { name: 'Cancel' }).click();

    await expect(page).toHaveURL(/\/users$/);
    await expect(userTable(page)).toBeVisible();
  });
});
