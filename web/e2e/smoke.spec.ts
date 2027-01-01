import { expect, test } from "@playwright/test";
import fs from "node:fs";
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

  await expect(page.locator("#announcement")).toContainText("Read 2 replays", { timeout: 90_000 });
  // Every game is on the one page under a pinned tab bar (the owner's choice of 27 Dec 2026): a tab scrolls to its
  // game, which comes to rest just under the bar, and lights up.
  const doublesTab = page.locator(".game-tab", { hasText: "doubles.slp" });
  await doublesTab.click();
  const doublesGame = page.locator(".game-slot", { has: page.locator(".game-header", { hasText: "doubles.slp" }) });
  await expect(doublesTab).toHaveClass(/selected/);
  await expect(doublesTab).toBeInViewport();
  await expect.poll(async () => Math.round((await doublesGame.boundingBox())?.y ?? -1), { timeout: 5_000 }).toBeLessThan(150);
  for (const heading of ["Stats", "Who hit whom", "Teamwork", "Kills", "Punishes"]) await expect(doublesGame.getByRole("heading", { name: heading, exact: false }).first()).toBeVisible();
  await expect(doublesGame.locator(".section-title", { hasText: "2v1" })).toBeVisible();
  await expect(doublesGame.locator(".game-header .result")).toContainText("won");
  // No id repeats now that several games share the page.
  expect(await page.evaluate(() => { const ids = [...document.querySelectorAll("[id]")].map((e) => e.id); return ids.filter((v, i) => ids.indexOf(v) !== i); })).toEqual([]);

  // Two games read make a session, at the top of the page.
  await page.locator(".session-tab").click();
  await expect(page.getByRole("heading", { name: /Session/ })).toBeInViewport();
  await expect(page.locator(".session-tab")).toHaveClass(/selected/);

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
  await expect(page.locator("#announcement")).toContainText("Read 3 replays", { timeout: 90_000 });
  await expect(page.locator(".game-tab:not(.session-tab)")).toHaveCount(3);
  // What a screen reader gets (31 Dec 2026): the status holds the message alone, focus is not left on the page's top once
  // the button that started the read is gone, one main landmark, and each game named by its heading.
  await expect(page.locator("#announcement")).toHaveText("Read 3 replays");
  await expect(page.locator(".queue-bar")).toBeFocused();
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("article", { name: /^Battlefield · 4:14/ })).toHaveCount(1);
  await expect(page.getByRole("columnheader", { name: "Openings / kill", exact: true })).toHaveCount(1);
  // The first game's timeline (TimelineChart, 31 Dec 2026): its layers drawn, a KO mark for each of the 15 stocks lost
  // (three players out, one three down), its table a row a stock, 16, and Enter on a hit opening that hit's punish.
  const timeline = page.getByRole("article", { name: /^Battlefield · 4:14/ }).locator("section.timeline");
  await expect(timeline.locator("path.layer").first()).toBeVisible();
  await expect(timeline.locator("g.ko")).toHaveCount(15);
  const chart = timeline.getByRole("application");
  // The pointer off the chart first: a hover sets the readout too, and the keys step on from wherever it left it.
  await page.mouse.move(0, 0);
  await chart.focus();
  await chart.press("ArrowRight");
  await expect(timeline.getByRole("status")).toContainText(/^Demo 2, \d:\d\d: .* on stock 1, hit by /);
  await chart.press("Enter");
  await expect(page.locator("tr.highlight")).toHaveCount(1);
  await timeline.getByRole("button", { name: "Show as a table" }).click();
  await expect(timeline.locator("table tbody tr")).toHaveCount(16);
  await timeline.getByRole("button", { name: "Show the chart" }).click();
  // The session's sets (SetsPanel, src/sets.mjs, 31 Dec 2026): the first two samples, four minutes apart, the partners
  // swapped, are one set; the third, 27 minutes later, is in none; a set's game button opens that game.
  const sets = page.locator("section.sets");
  await expect(sets.locator(".sets-list > li")).toHaveCount(1);
  await expect(sets).toContainText("2 games · rotating partners");
  await expect(sets).toContainText("Games won: Demo 3: 2 · Demo 1: 1 · Demo 2: 1 · Demo 4: 0");
  await expect(sets).toContainText("1 game had no game by the same four within 20 minutes before or after");
  await sets.getByRole("button", { name: "Open game 2, Battlefield" }).click();
  await expect(page.locator(".game-tab:not(.session-tab)").nth(1)).toHaveClass(/selected/);
  // A jump to the last game stays put: a game above it drawn after the scroll would push it down the page.
  const tabs = page.locator(".game-tab:not(.session-tab)");
  await tabs.nth(2).click();
  const slots = page.locator(".game-slot:not(#slot-session)");
  const top = async (n: number) => Math.round((await slots.nth(n).boundingBox())?.y ?? -99999);
  await expect.poll(() => top(2), { timeout: 5_000 }).toBeLessThan(150);
  await page.waitForTimeout(2_000);
  expect(await top(2)).toBeGreaterThan(0);
  expect(await top(2)).toBeLessThan(150);
  await expect(tabs.nth(2)).toHaveClass(/selected/);
  // Scrolled by hand into the second game, its tab lights up.
  await page.evaluate(() => { const el = document.querySelectorAll(".game-slot:not(#slot-session)")[1]; window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + 400 }); });
  await expect(tabs.nth(1)).toHaveClass(/selected/);
  await expect(page.getByText("DEMO#1").first()).toBeVisible();
  await page.locator(".session-tab").click();
  await expect(page.getByRole("heading", { name: /Session/ })).toBeVisible();
  for (const n of [1, 2, 3, 4]) await expect(page.getByText(`Demo ${n}`).first()).toBeVisible();

  expect(errors).toEqual([]);
});

// A big drop -- a whole Slippi folder -- is scanned and offered for choosing before any game is read (FolderPicker,
// 31 Dec 2026, the owner's pick of "whole-folder drop"). Fourteen copies of a sample game under Slippi's own names, seven
// on each of two nights: the latest night starts chosen, "all" takes both, a code narrows them, and the chosen are read.
test("a big drop is scanned and its games chosen by night and player before any is read", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const sample = fs.readFileSync(fileURLToPath(new URL("../public/samples/Game_20261019T190110.slp", import.meta.url)));
  // Written to the test's own output folder: Playwright takes no more than 50 MB of files from memory.
  const files = [19, 20].flatMap((day) => Array.from({ length: 7 }, (_, i) => {
    const file = test.info().outputPath(`Game_202610${day}T19${String(i).padStart(2, "0")}00.slp`);
    fs.writeFileSync(file, sample);
    return file;
  }));

  await page.goto("/");
  await page.locator('input[type="file"]:not([webkitdirectory])').setInputFiles(files);
  const picker = page.locator(".folder-picker");
  await expect(picker.getByRole("heading", { name: "Choose games to read" })).toBeVisible({ timeout: 60_000 });
  await expect(picker).toContainText("Found 14 replays: 14 teams games (2v2)");
  await expect(picker.locator(".night")).toHaveCount(2);
  const read = picker.locator(".picker-actions button.primary");
  await expect(read).toHaveText("Read 7 games");
  await picker.getByRole("button", { name: "all", exact: true }).click();
  await expect(read).toHaveText("Read 14 games");
  await picker.getByRole("button", { name: /DEMO#1/ }).click();
  await expect(read).toHaveText("Read 14 games");
  await picker.getByRole("button", { name: "latest", exact: true }).click();
  await read.click();
  await expect(picker).toHaveCount(0);
  await expect(page.locator("#announcement")).toContainText("Read 7 replays", { timeout: 110_000 });
  await expect(page.locator(".game-tab:not(.session-tab)")).toHaveCount(7);
  expect(errors).toEqual([]);
});

// History across nights (web/src/lib/history.ts, 31 Dec 2026): nothing is kept until a player is marked "This is me";
// then the teams games read are kept in this browser, shown again after a reload with no game read, and taken away
// by "Forget history".
test("marking yourself keeps your games as history, which a reload shows and Forget history takes away", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  await page.getByRole("button", { name: "Try three sample games" }).click();
  await expect(page.locator("#announcement")).toContainText("Read 3 replays", { timeout: 90_000 });
  await expect(page.locator(".history")).toHaveCount(0);
  await page.locator(".game-tab:not(.session-tab)").first().click();
  await page.locator("tr", { hasText: "DEMO#2" }).locator("button.me-toggle").first().click();
  const history = page.locator(".history");
  await expect(history.getByRole("heading", { name: /Your history · 1 night · 3 games/ })).toBeVisible();
  await expect(page.locator(".game-tab", { hasText: "History" })).toBeVisible();
  // The writes are not awaited by the page: wait for them to land before reloading.
  const stored = () =>
    page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const open = indexedDB.open("sds-history", 1);
          open.onsuccess = () => {
            const count = open.result.transaction("games").objectStore("games").count();
            count.onsuccess = () => {
              open.result.close();
              resolve(count.result);
            };
          };
        }),
    );
  await expect.poll(stored).toBe(3);

  await page.reload();
  await expect(history.getByRole("heading", { name: /Your history · 1 night · 3 games/ })).toBeVisible();
  await expect(history.locator("#history-partners")).toBeVisible();
  // The night's sets, DEMO#2 marked: one, the partners rotated, so no set won or lost.
  await expect(history.locator(".nights-table tbody tr").first()).toContainText("1 rotating");
  await expect(history.locator(".history-overall")).toContainText("Sets won–lost0–0 1 rotating");
  // A partner's duo card (1 Jan 2027), DEMO#2 marked: with DEMO#4 over two games, the figures worked straight from each
  // game's teamwork and 2v1 rows (.cache/debug/duo/expect.mjs), not through the page's own pooling.
  const partnersPanel = history.locator("section", { has: page.locator("#history-partners") });
  const demo4 = partnersPanel.getByRole("button", { name: "Demo 4" });
  await demo4.click();
  await expect(demo4).toHaveAttribute("aria-expanded", "true");
  const duo = partnersPanel.locator(".duo-detail");
  // Each value read off its own line, so that swapping the two sides in duosOf fails (found by review, 1 Jan 2027).
  const line = (label: string) => duo.locator("dl > div").filter({ has: page.locator("dt", { hasText: new RegExp("^" + label + "$") }) }).locator("dd");
  await expect(line("Record together")).toHaveText("0–2 0% of 2 games");
  await expect(line("Kills / deaths together")).toHaveText("13 / 16");
  await expect(line("You joined Demo 4's openings")).toHaveText("21% 16 of 75, 175% added");
  await expect(line("Demo 4 joined yours")).toHaveText("33% 11 of 33, 110% added");
  await expect(line("You finished their damage")).toHaveText("7 kills on 7 stocks Demo 4 had done more of the damage to");
  await expect(line("Demo 4 finished yours")).toHaveText("0 kills on 0 stocks you had done more of the damage to");
  await expect(line("Your 2v1s")).toHaveText("6 5 held until help was back · 0 took a stock · 1 lost a stock");
  await expect(line("Demo 4's 2v1s")).toHaveText("9 5 held until help was back · 4 took a stock · 0 lost a stock");
  const [duoImage] = await Promise.all([page.waitForEvent("download"), duo.getByRole("button", { name: "Save duo card as image" }).click()]);
  expect(duoImage.suggestedFilename()).toBe("duo-demo-4.png");
  expect(fs.readFileSync((await duoImage.path())!).subarray(1, 4).toString()).toBe("PNG");
  await demo4.click();
  await expect(duo).toHaveCount(0);
  // Results and matchups over the samples, DEMO#2 marked: Battlefield twice, won once; Pokémon Stadium once, lost.
  const stages = history.locator(".record-table").first();
  await expect(stages.locator("tr", { hasText: "Battlefield" })).toContainText("1–1");
  await expect(stages.locator("tr", { hasText: "Pokémon Stadium" })).toContainText("0–1");
  // A row opens its drill-down: DEMO#2 over the two Battlefield games, 5 kills and 8 deaths.
  const battlefield = stages.getByRole("button", { name: "Battlefield" });
  await battlefield.click();
  await expect(battlefield).toHaveAttribute("aria-expanded", "true");
  await expect(stages.locator(".record-detail")).toContainText("5 / 8");
  await battlefield.click();
  await expect(stages.locator(".record-detail")).toHaveCount(0);
  // A night saved as an image: a PNG named for its night.
  const [download] = await Promise.all([page.waitForEvent("download"), history.locator("button.save-image").first().click()]);
  expect(download.suggestedFilename()).toBe("night-2026-10-19.png");
  const png = fs.readFileSync((await download.path())!);
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect(png.length).toBeGreaterThan(10_000);
  // Results and matchups' four tables, then How you kill and die's two: over the samples DEMO#2 took 9 stocks and lost 12.
  await expect(history.locator(".record-table")).toHaveCount(6);
  const finishes = history.locator("section", { has: page.locator("#history-finishes") });
  await expect(finishes.locator("thead th").first()).toContainText("Your kills 9");
  await expect(finishes.locator(".record-table").nth(1).locator("thead th").first()).toContainText("Your deaths 12");
  // Games kept before their KOs were (31 Dec 2026): take the KOs off every stored game, as an older page saved them, and
  // reading the samples again rebuilds them -- before the review's fix a kept game was never saved again.
  const withKills = () =>
    page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const open = indexedDB.open("sds-history", 1);
          open.onsuccess = () => {
            const all = open.result.transaction("games").objectStore("games").getAll();
            all.onsuccess = () => {
              open.result.close();
              resolve(all.result.filter((g: { kills?: unknown }) => g.kills).length);
            };
          };
        }),
    );
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open("sds-history", 1);
        open.onsuccess = () => {
          const tx = open.result.transaction("games", "readwrite");
          const store = tx.objectStore("games");
          const all = store.getAll();
          all.onsuccess = () => {
            for (const g of all.result) {
              delete g.kills;
              store.put(g);
            }
          };
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  await expect(history.getByRole("heading", { name: /Your history · 1 night · 3 games/ })).toBeVisible();
  await expect(history.locator("#history-finishes")).toHaveCount(0);
  await page.getByRole("button", { name: "Try three sample games" }).click();
  await expect(page.locator("#announcement")).toContainText("Read 3 replays", { timeout: 90_000 });
  await expect.poll(withKills).toBe(3);
  await expect(finishes.locator("thead th").first()).toContainText("Your kills 9");
  await expect(history.getByRole("heading", { name: /Your history · 1 night · 3 games/ })).toBeVisible();
  await history.getByRole("button", { name: "Forget history" }).click();
  await history.getByRole("button", { name: "Forget history" }).click();
  await expect(history).toHaveCount(0);
  await expect.poll(stored).toBe(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Slippi Doubles Stats" })).toBeVisible();
  await expect(page.locator(".history")).toHaveCount(0);
  expect(errors).toEqual([]);
});

// A live session (WatchBar, src/lib/live.ts, 31 Dec 2026, the owner's pick): a watched folder's games of tonight are
// read, a game still being written (its raw length 0, as Slippi leaves it until the game ends) is waited for, and an
// older night's is passed over. The directory picker is Chrome's and Edge's and cannot be driven by a test: it is stood
// in for by the origin's private folder, a real directory handle the page reads the same way.
test("a watched folder's games of tonight are read, a game still being written once it is finished", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "the directory picker is Chrome's and Edge's alone");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(() => {
    (window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle("Slippi", { create: true });
  });
  await page.goto("/");
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry("Slippi", { recursive: true }).catch(() => {});
    const dir = await root.getDirectoryHandle("Slippi", { create: true });
    const bytes = async (name: string) => new Uint8Array(await (await fetch(new URL(`samples/${name}`, document.baseURI))).arrayBuffer());
    const put = async (name: string, data: Uint8Array) => {
      const writable = await (await dir.getFileHandle(name, { create: true })).createWritable();
      await writable.write(data);
      await writable.close();
    };
    // Slippi's own name for a game started `minutesAgo` minutes ago, in local time.
    const named = (minutesAgo: number) => {
      const d = new Date(Date.now() - minutesAgo * 60_000);
      const p = (n: number) => String(n).padStart(2, "0");
      return `Game_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.slp`;
    };
    await put(named(5), await bytes("Game_20261019T190110.slp"));
    const second = await bytes("Game_20261019T190533.slp");
    const writing = second.slice();
    writing.set([0, 0, 0, 0], 11);
    const inProgress = named(0);
    await put(inProgress, writing);
    await put("Game_20261019T193213.slp", await bytes("Game_20261019T193213.slp"));
    (window as unknown as { finish: () => Promise<void> }).finish = () => put(inProgress, second);
  });
  await page.getByRole("button", { name: "Watch a folder" }).click();
  await expect(page.getByText("Watching Slippi")).toBeVisible();
  await expect(page.locator("#announcement")).toHaveText("Read 1 replay", { timeout: 60_000 });
  await expect(page.locator(".game-tab:not(.session-tab)")).toHaveCount(1);
  await page.evaluate(() => (window as unknown as { finish: () => Promise<void> }).finish());
  await expect(page.locator(".game-tab:not(.session-tab)")).toHaveCount(2, { timeout: 30_000 });
  await expect(page.locator("#announcement")).toHaveText("Read 2 replays", { timeout: 60_000 });
  await page.getByRole("button", { name: "Stop watching" }).click();
  await expect(page.getByRole("button", { name: "Watch “Slippi” again" })).toBeVisible();
  expect(errors).toEqual([]);
});
