import { test, expect } from "@playwright/test";
import { HomePage } from "../pages/HomePage";
import { PortfolioPage } from "../pages/PortfolioPage";

test.describe("Home", () => {
    let homePage: HomePage;

    test.beforeEach(async ({ page }) => {
        homePage = new HomePage(page);
        await homePage.goto();
    });

    test("the main heading identifies the current page", async () => {
        await expect(homePage.heading).toBeVisible();
    });

    test("the tagline renders", async () => {
        await expect(homePage.tagline).toBeVisible();
    });

    test("the sidebar reports paper mode", async () => {
        await expect(homePage.sidebarMode).toHaveText("Mode: PAPER");
    });

    // The metric value is found by scoping to the container that holds its label,
    // so this assertion is not the locator restating its own search text. Leaving
    // paper mode takes a deliberate edit in the application source, which means a
    // value other than PAPER here is the safety rail visibly changing state.
    test("the trading mode metric reports PAPER", async () => {
        await expect(homePage.tradingModeValue).toHaveText("PAPER");
    });

    test("the sidebar and the metric agree on the trading mode", async () => {
        // innerText auto-waits for the element but resolves once, with no
        // assertion-style retry -- it returns whatever the content is at that
        // instant. Gate on visibility so the value is read after it settles.
        await expect(homePage.tradingModeValue).toBeVisible();
        const metricMode = (await homePage.tradingModeValue.innerText()).trim();

        await expect(homePage.sidebarMode).toContainText(metricMode);
    });

    // The ten tests below assert that each destination is PRESENT. None of
    // them asserts that a destination WORKS. This one clicks and checks that
    // the main region's title changed, which is the difference between a link
    // existing and a link resolving. beforeEach re-navigates for every test,
    // so the click cannot leak into any other case.
    test("clicking a navigation destination loads that page", async ({ page }) => {
        const portfolioPage = new PortfolioPage(page);
        await homePage.navItem("Portfolio").click();
        await expect(portfolioPage.heading).toBeVisible();
    });

    const navNames = [
        "Home",
        "Portfolio",
        "Discovery",
        "Strategy Lab",
        "Backtesting",
        "Alerts",
        "Signals",
        "Sentiment",
        "Auto-Trader",
        "Settings",
    ];

    for (const name of navNames) {
        test(`every navigation destination is present: ${name}`, async () => {
            await expect(homePage.navItem(name)).toBeVisible();
        });
    }
});
