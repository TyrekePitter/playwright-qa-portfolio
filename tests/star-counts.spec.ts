import { test, expect, Page, Route } from "@playwright/test";

// Target: the jsonplaceholder.typicode.com homepage, a third-party page.
// It ships a built-in star count for two repositories, then fetches each one
// from api.github.com and overwrites the count if the reply is usable.
// Both GitHub calls are mocked here. GitHub is never contacted.

const HOME = "https://jsonplaceholder.typicode.com/";
const JSON_SERVER = "https://api.github.com/repos/typicode/json-server";
const LOWDB = "https://api.github.com/repos/typicode/lowdb";

const MOCKED_STARS = 1234;
const MOCKED_DISPLAY = "1.2k";
const LOWDB_STARS = 4321;
const LOWDB_DISPLAY = display(LOWDB_STARS);

// The page's own display rule, restated so the built-in count can be derived
// from whatever number the served HTML carries today.
function display(n: number): string {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

function starCount(page: Page, repo: string) {
  return page.locator(`a[data-repo="${repo}"] .stars`);
}

function reply(route: Route, status: number, stars: number) {
  return route.fulfill({
    status,
    // The page calls a different origin, so the mock has to allow it.
    headers: { "access-control-allow-origin": "*" },
    json: { stargazers_count: stars },
  });
}

/**
 * Installs the mocks, loads the page, and returns once the page has had the
 * json-server outcome and then the lowdb one.
 *
 * "The count did not change" is true before the page has handled anything, so
 * it cannot be asserted straight away. The lowdb reply is held until the
 * json-server request has finished or failed. When the lowdb count changes on
 * screen, the json-server outcome was delivered first.
 */
async function openWithMocks(page: Page, jsonServer: (route: Route) => Promise<void>) {
  const seen = { jsonServerHits: 0, unhandled: [] as string[], pageErrors: [] as string[] };
  page.on("pageerror", (error) => seen.pageErrors.push(error.message));

  let settle!: () => void;
  const jsonServerSettled = new Promise<void>((resolve) => (settle = resolve));
  page.on("requestfinished", (request) => request.url() === JSON_SERVER && settle());
  page.on("requestfailed", (request) => request.url() === JSON_SERVER && settle());

  // Analytics and ad scripts are not under test and must not be able to
  // raise a page error here.
  await page.route(
    (url) => !["jsonplaceholder.typicode.com", "api.github.com"].includes(url.hostname),
    (route) => route.abort(),
  );

  // Registered before the two mocks: Playwright tries the newest route first,
  // so only a GitHub request that neither mock claims reaches this one.
  await page.route("https://api.github.com/**", (route) => {
    seen.unhandled.push(route.request().url());
    return route.abort();
  });
  await page.route(JSON_SERVER, (route) => {
    seen.jsonServerHits += 1;
    return jsonServer(route);
  });
  await page.route(LOWDB, async (route) => {
    await jsonServerSettled;
    await reply(route, 200, LOWDB_STARS);
  });

  const document = await page.goto(HOME);
  const html = await document!.text();
  const served = html.match(/data-repo="typicode\/json-server"[\s\S]*?class="stars">(\d+)</);
  expect(served, "built-in json-server count in the served HTML").not.toBeNull();
  const builtIn = display(Number(served![1]));
  expect(builtIn, "built-in count must be distinguishable from the mock").not.toBe(MOCKED_DISPLAY);

  // If lowdb already showed the mocked display, the wait below would pass
  // before the page had handled anything.
  const lowdbServed = html.match(/data-repo="typicode\/lowdb"[\s\S]*?class="stars">(\d+)</);
  expect(lowdbServed, "built-in lowdb count in the served HTML").not.toBeNull();
  expect(display(Number(lowdbServed![1])), "built-in lowdb count must be distinguishable from the mock").not.toBe(LOWDB_DISPLAY);

  await expect(starCount(page, "typicode/lowdb")).toHaveText(LOWDB_DISPLAY);

  return { seen, builtIn };
}

test.describe("GitHub star counts with a mocked API", () => {
  test("a successful reply replaces the built-in count", async ({ page }) => {
    const { seen } = await openWithMocks(page, (route) => reply(route, 200, MOCKED_STARS));

    expect(seen.jsonServerHits).toBe(1);
    await expect(starCount(page, "typicode/json-server")).toHaveText(MOCKED_DISPLAY);
    expect(seen.unhandled).toEqual([]);
    expect(seen.pageErrors).toEqual([]);
  });

  test("a server error keeps the built-in count, even with a count in the body", async ({ page }) => {
    const { seen, builtIn } = await openWithMocks(page, (route) => reply(route, 500, MOCKED_STARS));

    expect(seen.jsonServerHits).toBe(1);
    await expect(starCount(page, "typicode/json-server")).toHaveText(builtIn);
    expect(seen.unhandled).toEqual([]);
    expect(seen.pageErrors).toEqual([]);
  });

  test("an aborted request keeps the built-in count and raises no page error", async ({ page }) => {
    const { seen, builtIn } = await openWithMocks(page, (route) => route.abort());

    expect(seen.jsonServerHits).toBe(1);
    await expect(starCount(page, "typicode/json-server")).toHaveText(builtIn);
    expect(seen.unhandled).toEqual([]);
    expect(seen.pageErrors).toEqual([]);
  });
});
