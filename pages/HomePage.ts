import { Page, Locator } from "@playwright/test";

export class HomePage {
    readonly page: Page;
    readonly heading: Locator;
    readonly tagline: Locator;
    readonly sidebarMode: Locator;
    readonly connectionBanner: Locator;
    readonly tradingModeValue: Locator;
    readonly brokerValue: Locator;
    readonly versionValue: Locator;

    constructor(page: Page) {
        this.page = page;
        // The sidebar renders an identical h1 for the app shell, so the locator
        // is scoped to the main region to name the page title, not the shell.
        this.heading = page.getByTestId("stMain").getByRole("heading", { name: "AlphaEdge" });
        this.tagline = page.getByText("Your Personal Trading & Investing Platform");
        this.sidebarMode = page.getByText("Mode: PAPER");
        this.connectionBanner = page.getByText("Connected to Alpaca paper trading");
        this.tradingModeValue = this.metricValue("Trading Mode");
        this.brokerValue = this.metricValue("Broker");
        this.versionValue = this.metricValue("Version");
    }

    // Streamlit metrics pair a label and a value as siblings inside one container,
    // so a value is reached by scoping to the container holding its label.
    private metricValue(label: string): Locator {
        return this.page
            .getByTestId("stMetric")
            .filter({
                has: this.page.getByTestId("stMetricLabel").getByText(label, { exact: true }),
            })
            .getByTestId("stMetricValue");
    }

    // The radio input itself is CSS-hidden; Streamlit paints a styled label
    // over it, and that label is what a user actually clicks. Target the
    // visible text, scoped to the sidebar so a nav name cannot match the
    // same word rendered elsewhere on the page.
    navItem(name: string): Locator {
        return this.page.getByTestId("stSidebar").getByText(name, { exact: true });
    }

    async goto() {
        await this.page.goto("/");
    }
}
