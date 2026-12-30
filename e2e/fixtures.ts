import { test as base, expect, Page, Route } from '@playwright/test';

/**
 * The suites run the real app against test data for /api/users.
 *
 * The demo API behind proxy.conf.json allows 250 requests per day and IP address. One run of
 * the suites over all browsers uses more than that, after which every page shows an error
 * instead of the user list. Requests to other hosts are aborted for the same reason: the result
 * must not depend on the network.
 */
export const TOTAL_USERS = 12;

const USERS = Array.from({ length: TOTAL_USERS }, (_, i) => ({
  id: i + 1,
  email: `user${i + 1}@example.com`,
  first_name: `First${'abcdefghijkl'[i]}`,
  last_name: 'Tester',
}));

async function answerUsers(route: Route): Promise<void> {
  const request = route.request();
  const url = new URL(request.url());
  const id = /\/users\/(\d+)$/.exec(url.pathname)?.[1];

  if (request.method() === 'DELETE') {
    return route.fulfill({ status: 204 });
  }
  if (request.method() !== 'GET') {
    return route.fulfill({
      status: request.method() === 'POST' ? 201 : 200,
      json: { ...request.postDataJSON(), id: id ?? TOTAL_USERS + 1 },
    });
  }
  if (id) {
    const user = USERS[Number(id) - 1];
    return user ? route.fulfill({ json: { data: user } }) : route.fulfill({ status: 404, json: {} });
  }

  const page = Number(url.searchParams.get('page') ?? 1);
  const perPage = Number(url.searchParams.get('per_page') ?? 6);
  return route.fulfill({
    json: {
      page,
      per_page: perPage,
      total: USERS.length,
      total_pages: Math.ceil(USERS.length / perPage),
      data: USERS.slice((page - 1) * perPage, page * perPage),
    },
  });
}

export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    // Icon font and avatars come from other hosts, and the page waits for them
    await page.route(url => url.origin !== new URL(baseURL!).origin, route => route.abort());
    await page.route('**/api/users**', answerUsers);
    await use(page);
  },
});

/** The table of the user list page (the right-hand panel has a user list of its own). */
export const userTable = (page: Page) => page.getByRole('table', { name: 'User List' });

/** The page content, without header, sidebar and right-hand panel. */
export const content = (page: Page) => page.getByRole('main');

export { expect };
