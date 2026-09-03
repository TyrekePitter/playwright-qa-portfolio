import { Page, Locator } from "@playwright/test";

export class PortfolioPage {
    readonly page: Page;
    readonly heading: Locator;

    constructor(page: Page) {
        this.page = page;
        // The sidebar renders an identical h1 for the app shell on every
        // page, so the locator is scoped to the main region to name the
        // page title. The rendered text carries a leading emoji before
        // the words; getByRole matches its name option as a substring,
        // so the assertion never has to reproduce a character that is
        // invisible in a screenshot.
        this.heading = this.page
            .getByTestId("stMain")
            .getByRole("heading", { name: "Portfolio Tracker" });
    }
}
