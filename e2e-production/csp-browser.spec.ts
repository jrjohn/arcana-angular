import { test as base, expect, Page } from '@playwright/test';

/**
 * Real-browser run of the production image under its own Content-Security-Policy.
 * /api is answered by the test (the image has no backend); everything else, including the
 * policy, comes from the image. Third-party hosts are aborted so the result does not depend
 * on the network: the browser checks the policy before it sends a request, so a blocked URL
 * is still reported as a violation.
 */
const USERS = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  email: `user${i + 1}@example.com`,
  first_name: `First${'abcdefghijkl'[i]}`,
  last_name: 'Tester',
  // Odd users have an image avatar, even users the inline-styled initials fallback.
  ...(i % 2 === 0 ? { avatar: `https://images.example.com/${i + 1}.jpg` } : {}),
}));

async function serveApi(page: Page): Promise<void> {
  await page.route('**/api/users**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const id = /\/users\/(\d+)$/.exec(url.pathname)?.[1];
    if (request.method() === 'DELETE') {
      return route.fulfill({ status: 204 });
    }
    if (request.method() !== 'GET') {
      return route.fulfill({ status: 201, json: { ...request.postDataJSON(), id: id ?? 13 } });
    }
    if (id) {
      return route.fulfill({ json: { data: USERS[Number(id) - 1] } });
    }
    const pageNumber = Number(url.searchParams.get('page') ?? 1);
    const perPage = Number(url.searchParams.get('per_page') ?? 6);
    return route.fulfill({
      json: {
        page: pageNumber,
        per_page: perPage,
        total: USERS.length,
        total_pages: Math.ceil(USERS.length / perPage),
        data: USERS.slice((pageNumber - 1) * perPage, pageNumber * perPage),
      },
    });
  });
}

const test = base.extend<{ violations: string[] }>({
  violations: async ({ page, baseURL }, use) => {
    const violations: string[] = [];
    await page.exposeFunction('reportCspViolation', (text: string) => violations.push(text));
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', event => {
        (window as unknown as { reportCspViolation(text: string): void }).reportCspViolation(
          `${event.effectiveDirective} blocked ${event.blockedURI}`
        );
      });
    });
    // Violations raised before or outside the document listener still reach the console.
    page.on('console', message => {
      if (/content security policy/i.test(message.text())) {
        violations.push(message.text());
      }
    });
    await page.route(url => url.origin !== new URL(baseURL!).origin, route => route.abort());
    await serveApi(page);
    await use(violations);
  },
});

test.describe('App under the production Content-Security-Policy', () => {
  test('home page', async ({ page, violations }) => {
    const response = await page.goto('/');
    expect(response!.headers()['content-security-policy']).toContain("script-src 'self'");
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator('h1').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(violations).toEqual([]);
  });

  test('user list, pagination, tooltip and delete dialog', async ({ page, violations }) => {
    await page.goto('/users');
    const rows = page.locator('tbody tr');
    await expect(rows.first()).toContainText('Firsta Tester');

    await page.locator('ngb-pagination').getByText('2', { exact: true }).click();
    await expect(rows.first()).not.toContainText('Firsta Tester');

    const deleteButton = rows.first().locator('.btn-outline-danger');
    await deleteButton.hover();
    await expect(page.locator('ngb-tooltip-window')).toBeVisible();
    await deleteButton.click();
    await expect(page.locator('ngb-modal-window')).toBeVisible();
    expect(violations).toEqual([]);
  });

  test('user detail, with and without an avatar image', async ({ page, violations }) => {
    await page.goto('/users/1');
    await expect(page.locator('h2')).toContainText('Firsta Tester');
    await page.goto('/users/2');
    await expect(page.locator('h2')).toContainText('Firstb Tester');
    // The inline style="" of the initials fallback is applied, not dropped by the policy.
    await expect(page.locator('.card-body .rounded-circle').first()).toHaveCSS('width', '120px');
    expect(violations).toEqual([]);
  });

  test('create user form submits', async ({ page, violations }) => {
    await page.goto('/users/new');
    await page.locator('#firstName').fill('Ada');
    await page.locator('#lastName').fill('Tester');
    await page.locator('#email').fill('ada@example.com');
    await page.locator('#avatar').fill('https://images.example.com/ada.jpg');
    await expect(page.getByAltText('Avatar preview')).toBeAttached();
    const [created] = await Promise.all([
      page.waitForRequest(request => request.method() === 'POST'),
      page.locator('button[type="submit"]').click(),
    ]);
    expect(created.postDataJSON()).toMatchObject({ email: 'ada@example.com' });
    await expect(page).not.toHaveURL(/\/new$/);
    expect(violations).toEqual([]);
  });

  test('edit user form loads', async ({ page, violations }) => {
    await page.goto('/users/1/edit');
    await expect(page.locator('#firstName')).toHaveValue('Firsta');
    expect(violations).toEqual([]);
  });

  // Without this, the "no violations" checks above could pass because nothing is enforced
  // or nothing is recorded.
  test('an injected inline script is blocked and recorded', async ({ page, violations }) => {
    await page.goto('/home');
    await page.evaluate(() => {
      const script = document.createElement('script');
      script.textContent = 'window.injected = true';
      document.body.append(script);
    });
    expect(await page.evaluate(() => 'injected' in window)).toBe(false);
    await expect.poll(() => violations.join('\n')).toContain('script-src-elem blocked inline');
  });

  test('another page cannot frame the app', async ({ page, violations, baseURL }) => {
    await page.setContent(`<iframe src="${baseURL}/home"></iframe>`);
    await expect.poll(() => violations.join('\n')).toContain('frame-ancestors');
    await expect(page.frameLocator('iframe').locator('app-root')).toHaveCount(0);
  });
});
