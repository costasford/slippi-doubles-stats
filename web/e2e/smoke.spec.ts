import { expect, test } from "@playwright/test";
import { fileURLToPath } from "node:url";

// The page as a visitor meets it: it loads, reads a replay dropped on it in its worker, and shows the report. The
// numbers are checked elsewhere (scripts/check-build.mjs, the built worker against src/); this asks only that the
// page works -- the thing nothing else checked before a push redeployed it. The fixtures are the repository's own,
// slp/ (no player in them has a connect code).
const fixture = (name: string) => fileURLToPath(new URL(`../../slp/${name}`, import.meta.url));

test("a doubles replay is read and its report shown, with no error in the page", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Slippi Doubles Stats" })).toBeVisible();
  // The file picker, not the folder one.
  await page.locator('input[type="file"]:not([webkitdirectory])').setInputFiles([fixture("doubles.slp"), fixture("pummel.slp")]);

  await expect(page.getByRole("status")).toContainText("Read 2 replays", { timeout: 90_000 });
  // The first game read opens by itself; open the doubles one by its tab either way.
  await page.locator(".game-tab", { hasText: "doubles.slp" }).click();
  for (const heading of ["Stats", "Who hit whom", "Teamwork", "Kills", "Punishes"]) await expect(page.getByRole("heading", { name: heading, exact: false }).first()).toBeVisible();
  await expect(page.locator(".section-title", { hasText: "2v1" })).toBeVisible();
  await expect(page.locator(".game-header .result")).toContainText("won");

  // Two games read make a session.
  await page.locator(".session-tab").click();
  await expect(page.getByRole("heading", { name: /Session/ })).toBeVisible();

  // Hiding names takes the file names out of the tabs.
  await page.getByLabel("Hide names and codes").check();
  await expect(page.locator(".game-tab", { hasText: "doubles.slp" })).toHaveCount(0);

  expect(errors).toEqual([]);
});

// The three sample games ship with the page (web/public/samples/) and read as dropped files do, under their made-up
// names: the button is a visitor's first click when they have no replay to hand.
test("the sample games are fetched, read and pooled, under made-up names", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  await page.getByRole("button", { name: "Try three sample games" }).click();
  await expect(page.getByRole("status")).toContainText("Read 3 replays", { timeout: 90_000 });
  await expect(page.locator(".game-tab:not(.session-tab)")).toHaveCount(3);
  await expect(page.getByText("DEMO#1").first()).toBeVisible();
  await page.locator(".session-tab").click();
  await expect(page.getByRole("heading", { name: /Session/ })).toBeVisible();
  for (const n of [1, 2, 3, 4]) await expect(page.getByText(`Demo ${n}`).first()).toBeVisible();

  expect(errors).toEqual([]);
});
