import { expect, test, type Page } from "@playwright/test";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "admin@mhobkhmer.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "change-me-now";

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

test.describe("public site", () => {
  test("home page loads with data from the API", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("POMODORO");
    await expect(page.getByRole("tab")).toHaveCount(6);
    for (const id of ["sala", "menu", "tavola", "visit", "reserve"]) await expect(page.locator(`#${id}`)).toBeAttached();
    await page.waitForTimeout(2500); // let the intro finish
    expect(errors).toEqual([]);
  });

  test("dish switcher: tabs, arrows and keyboard", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: /BASILICO/ }).click();
    await expect(page.getByRole("tab", { name: /BASILICO/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("[aria-live='polite']").first()).toContainText("Trofie al Pesto");
    await expect(page.locator("h1")).toContainText("BASILICO");

    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: /LIMONE/ })).toHaveAttribute("aria-selected", "true");

    await page.getByRole("button", { name: "Next dish" }).click();
    await expect(page.getByRole("tab", { name: /TARTUFO/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("h1")).toContainText("TARTUFO");
  });

  test("reservation validates and submits", async ({ page }) => {
    await page.goto("/");
    await page.locator("#reserve").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: /reserve the table/i }).click();
    await expect(page.getByText("Tell us who the table is for")).toBeVisible();

    const d = new Date(Date.now() + 2 * 86_400_000);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    await page.locator("#reserve-name").fill("E2E Guest");
    await page.locator("#reserve-phone").fill("+855 12 345 678");
    await page.locator("#reserve-email").fill("e2e@example.com");
    await page.locator("#reserve-date").fill(date);
    await page.locator("#reserve-time").selectOption("19:30");
    await page.locator("#reserve-guests").selectOption("4");
    await page.getByRole("button", { name: /reserve the table/i }).click();
    await expect(page.locator("#reserve-success")).toBeVisible();
  });
});

test.describe("admin", () => {
  test("login, create a dish, then delete it", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.getByLabel("Email").fill(ADMIN_EMAIL);
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /\w/ })).toContainText("Incorrect email or password");

    await page.getByLabel("Password").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

    await page.getByRole("link", { name: "Dishes" }).first().click();
    await expect(page.getByRole("link", { name: "POMODORO" })).toBeVisible();
    await page.getByRole("link", { name: "+ New dish" }).click();

    const name = `E2E ${Date.now().toString().slice(-5)}`;
    await page.getByLabel("Name", { exact: true }).fill(name);
    await expect(page.getByLabel("Slug")).toHaveValue(/^e2e-\d+$/);
    await page.getByLabel("Number").fill("99");
    await page.getByLabel("Price").fill("21");
    await page.getByLabel("Headline").fill("Made by a robot, eaten by humans.");
    await page.getByRole("button", { name: "Create dish" }).click();
    await expect(page).toHaveURL(/\/admin\/dishes\/\d+\?tab=images/);
    await expect(page.getByText("Dish created")).toBeVisible();

    await page.getByRole("button", { name: "Delete", exact: true }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox").fill(name);
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/admin\/dishes$/);
    await expect(page.getByRole("link", { name })).toHaveCount(0);
  });

  test("the e2e reservation shows up and can be confirmed then deleted", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(ADMIN_EMAIL);
    await page.getByLabel("Password").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.getByRole("link", { name: "Reservations" }).first().click();
    await page.getByLabel("Search").fill("E2E Guest");
    const row = page.getByRole("row", { name: /E2E Guest/ }).first();
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Confirm" }).click();
    await expect(row.getByText("confirmed")).toBeVisible();
    await row.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Reservation deleted")).toBeVisible();
  });
});
